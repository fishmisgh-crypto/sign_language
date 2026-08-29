"""Extract MediaPipe hand landmarks from the Kaggle ASL Alphabet images.

WHY THIS EXISTS
---------------
The shipped alphabet classifier takes a 224x224 RGB crop and runs an
EfficientNet over the pixels. That model reports val_accuracy 1.0, which is
meaningless: the Kaggle corpus is near-duplicate frames of one hand in one
room under one light, so a random split leaks, and what the network actually
learned is that room.

The `web/` implementation does it the right way and proves the point -- it
feeds MediaPipe's hand geometry to the model, not pixels. Landmarks are
invariant to skin tone, lighting, background, sleeve and camera quality,
because they *are* the sign. That is the difference between a model that
recognises a handshape and one that recognises a photograph.

This script converts the image corpus into that representation, so the
alphabet model can be retrained on geometry.

OUTPUT
------
ml/artifacts_alphabet/landmarks.npz with:
    X          float32 [N, 63]   normalised, contract section 3
    y          int32   [N]       class index into labels
    labels     the 29 class names, in the frozen order
    sources    the file each row came from, for auditing

Normalisation is imported from ml/features.py rather than re-implemented, so
there is exactly one definition of it in the project.
"""

from __future__ import annotations

import argparse
import os
import sys
import time

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config  # noqa: E402
from features import normalize_hand  # noqa: E402

# 28 classes, NOT the image model's 29.
#
# `nothing` is deliberately absent. A landmark model cannot represent it: when
# there is no hand there are no landmarks, so the class has no features and
# extraction detects 0% of it (measured, not assumed). That is not a gap -- it
# is the representation being honest. "No hand in view" is a *structural*
# state, already handled upstream by FramingIssue.noHands, and asking a
# classifier to name the absence of its own input was only ever a workaround
# for a pixel model that always had 224x224 of something to look at.
LABELS = [chr(c) for c in range(ord("A"), ord("Z") + 1)] + ["del", "space"]

DEFAULT_DATASET = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "eslt", "dataset", "train",
)
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "artifacts_alphabet")


HAND_TASK = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "app", "assets", "models", "hand_landmarker.task",
)


class _Detector:
    """One landmark source, whichever MediaPipe API this machine has.

    mediapipe 1.x dropped the legacy `solutions.hands` module in favour of
    Tasks. Both are supported here because the answer must not depend on which
    version happens to be installed -- and the Tasks path reuses the exact
    `hand_landmarker.task` the Android app ships, so training and inference see
    the same detector rather than two that merely resemble each other.

    IMAGE mode matters either way: the corpus is unrelated stills, and a video
    pipeline would try to track a hand across images with no temporal
    relationship, quietly degrading detections.
    """

    def __init__(self, min_confidence: float):
        import mediapipe as mp

        self._legacy = None
        self._tasks = None

        if hasattr(mp, "solutions") and hasattr(mp.solutions, "hands"):
            self._legacy = mp.solutions.hands.Hands(
                static_image_mode=True,
                max_num_hands=1,
                min_detection_confidence=min_confidence,
            )
            self.backend = "solutions.hands"
            return

        from mediapipe.tasks import python as mp_python
        from mediapipe.tasks.python import vision

        if not os.path.exists(HAND_TASK):
            raise SystemExit(f"hand_landmarker.task not found at {HAND_TASK}")

        self._mp = mp
        self._tasks = vision.HandLandmarker.create_from_options(
            vision.HandLandmarkerOptions(
                base_options=mp_python.BaseOptions(model_asset_path=HAND_TASK),
                running_mode=vision.RunningMode.IMAGE,
                num_hands=1,
                min_hand_detection_confidence=min_confidence,
            )
        )
        self.backend = "tasks.HandLandmarker"

    def landmarks(self, rgb):
        """21x3 float array for the single detected hand, or None."""
        if self._legacy is not None:
            result = self._legacy.process(rgb)
            if not result.multi_hand_landmarks:
                return None
            return np.array(
                [[p.x, p.y, p.z] for p in result.multi_hand_landmarks[0].landmark],
                dtype=np.float64,
            )

        image = self._mp.Image(
            image_format=self._mp.ImageFormat.SRGB, data=rgb,
        )
        result = self._tasks.detect(image)
        if not result.hand_landmarks:
            return None
        return np.array(
            [[p.x, p.y, p.z] for p in result.hand_landmarks[0]],
            dtype=np.float64,
        )

    def close(self):
        if self._legacy is not None:
            self._legacy.close()
        if self._tasks is not None:
            self._tasks.close()


def build_detector(min_confidence: float):
    return _Detector(min_confidence)


def extract(dataset_dir: str, per_class: int, min_confidence: float):
    import cv2

    detector = build_detector(min_confidence)
    print("detector     : " + detector.backend)

    X: list[np.ndarray] = []
    y: list[int] = []
    sources: list[str] = []
    missed = {label: 0 for label in LABELS}
    seen = {label: 0 for label in LABELS}

    started = time.time()
    for index, label in enumerate(LABELS):
        class_dir = os.path.join(dataset_dir, label)
        if not os.path.isdir(class_dir):
            print(f"  ! missing class directory: {class_dir}")
            continue

        files = sorted(os.listdir(class_dir))[:per_class]
        for name in files:
            path = os.path.join(class_dir, name)
            image = cv2.imread(path)
            if image is None:
                continue
            seen[label] += 1

            points = detector.landmarks(cv2.cvtColor(image, cv2.COLOR_BGR2RGB))
            if points is None:
                # 'nothing' legitimately has no hand. Everywhere else a miss is
                # a real detection failure and is counted, because a silently
                # shrinking dataset is how a class ends up untrained.
                missed[label] += 1
                continue

            X.append(normalize_hand(points))
            y.append(index)
            sources.append(f"{label}/{name}")

        rate = 100.0 * (seen[label] - missed[label]) / max(seen[label], 1)
        print(f"  {label:>7}: {seen[label] - missed[label]:5d}/{seen[label]:5d} "
              f"detected ({rate:5.1f}%)")

    detector.close()
    print(f"\nextracted {len(X)} samples in {time.time() - started:.0f}s")
    return np.asarray(X, dtype=np.float32), np.asarray(y, dtype=np.int32), sources, missed


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset", default=DEFAULT_DATASET)
    parser.add_argument("--per-class", type=int, default=400,
                        help="images per class; 400 x 29 is plenty for 63 features")
    parser.add_argument("--min-confidence", type=float, default=0.3,
                        help="low on purpose: these are clean, close-up stills")
    args = parser.parse_args()

    if not os.path.isdir(args.dataset):
        print(f"dataset not found: {args.dataset}", file=sys.stderr)
        return 1

    print(f"dataset      : {args.dataset}")
    print(f"per class    : {args.per_class}")
    print(f"normalisation: contract section 3 (ml/features.normalize_hand)\n")

    X, y, sources, missed = extract(args.dataset, args.per_class, args.min_confidence)

    if len(X) == 0:
        print("no landmarks extracted", file=sys.stderr)
        return 1

    os.makedirs(OUT_DIR, exist_ok=True)
    out = os.path.join(OUT_DIR, "landmarks.npz")
    np.savez_compressed(
        out,
        X=X,
        y=y,
        labels=np.array(LABELS),
        sources=np.array(sources),
    )

    counts = np.bincount(y, minlength=len(LABELS))
    print("\nper-class sample counts:")
    for label, n in zip(LABELS, counts):
        flag = "  <-- THIN" if n < 50 else ""
        print(f"  {label:>7}: {n}{flag}")

    print(f"\nfeature width: {X.shape[1]} (21 landmarks x 3, contract HAND_FEATURES="
          f"{config.HAND_FEATURES})")
    print(f"wrote {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
