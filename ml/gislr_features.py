"""Feature extraction for the Google Isolated Sign Language corpus.

WHY THIS EXISTS ALONGSIDE features.py
-------------------------------------
`ml/features.py` implements the v2 contract: both hands (126) plus a 9-point
pose subset (27) = 153 features per frame. That contract was written before
anyone measured what the data actually contains. Measuring it changes the
design substantially:

    two-handed sequences .............. 0 / 60 sampled
    weak-hand frame coverage .......... 0.00
    dominant hand: right / left ....... 37 / 23
    dominant hand present in frame .... 67% (median 70%)
    sequence length ................... min 6, median 23, max 205

Three consequences, each of which the v2 contract pays for and gets nothing
back:

1. HALF THE VECTOR IS STRUCTURALLY ZERO. Every sequence is one-handed, so 63 of
   the 126 hand features are always empty. The network spends capacity learning
   that a third of its input is dead.

2. LEFT-HANDED SIGNERS ARE A SEPARATE LANGUAGE. Unmirrored, "drink" signed with
   the left hand and "drink" signed with the right are different points in
   feature space, so the model must learn each sign twice from half the
   examples. Mirroring lefties onto righties is close to a free doubling of the
   data.

3. A THIRD OF EVERY SEQUENCE IS NOISE. Frames where MediaPipe found no hand
   carry no information about which sign is being made, but they dilute the
   resampled window and drag the temporal average toward nothing.

This module fixes all three, and adds the two signals the corpus supports that
the v2 contract omits: motion, and the lips.

WHY MOTION
    `docs/model_report.md` records that velocity features left mean accuracy
    unchanged (68.5% vs 68.9%) but cut fold-to-fold spread 2.7x, from +/-4.1%
    to +/-1.5%. A model that scores the same but varies a third as much across
    participants is the better model — that spread IS generalisation error.

WHY LIPS
    A large share of signs are disambiguated by mouth shape; the corpus ships
    468 face landmarks and the v2 contract discards all of them. A compact lip
    subset is cheap and is what the strong public GISLR solutions used.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

# MediaPipe Holistic topology, as shipped in the competition parquets.
HAND_POINTS = 21

# Shoulders, elbows, wrists. The arm carries where the sign is made relative to
# the body, which is what separates signs with identical handshapes.
POSE_ARM = (11, 12, 13, 14, 15, 16)

# A compact outer/inner lip ring from the 468-point FaceMesh. Twenty points is
# enough to separate an open mouth from a rounded one from a closed one, which
# is the distinction that actually carries meaning.
LIPS = (
    61, 291, 0, 17, 40, 270, 39, 269, 37, 267,
    84, 314, 81, 311, 178, 402, 13, 14, 87, 317,
)

T = 32  # frames per window, matching the existing temporal contract
EPS = 1e-6


def _pivot(df: pd.DataFrame, kind: str, count: int) -> np.ndarray:
    """[frames, count, 3] for one landmark type, NaN where absent."""
    sub = df[df["type"] == kind]
    frames = np.sort(df["frame"].unique())
    out = np.full((len(frames), count, 3), np.nan, dtype=np.float32)
    if sub.empty:
        return out
    index = {f: i for i, f in enumerate(frames)}
    rows = sub["frame"].map(index).to_numpy()
    cols = sub["landmark_index"].to_numpy()
    out[rows, cols, 0] = sub["x"].to_numpy()
    out[rows, cols, 1] = sub["y"].to_numpy()
    out[rows, cols, 2] = sub["z"].to_numpy()
    return out


def _present(hand: np.ndarray) -> np.ndarray:
    """Per-frame mask: True where the hand was detected at all."""
    return ~np.isnan(hand[:, :, 0]).all(axis=1)


def dominant_hand(left: np.ndarray, right: np.ndarray):
    """The hand that is actually signing, and whether it was the left one.

    Chosen by frame coverage rather than by a handedness label: the label says
    which hand it is, coverage says which hand is doing the work. In this
    corpus they agree, because nobody signs with both.
    """
    lf, rf = _present(left).mean(), _present(right).mean()
    return (left, True) if lf > rf else (right, False)


def _normalise_points(points: np.ndarray, origin: np.ndarray, scale: np.ndarray) -> np.ndarray:
    """Translate to `origin` and divide by `scale`, per frame."""
    centred = points - origin[:, None, :]
    safe = np.where(scale < EPS, 1.0, scale)
    return centred / safe[:, None, None]


def _resample(seq: np.ndarray, length: int = T) -> np.ndarray:
    """Uniformly resample a variable-length sequence to `length` frames.

    Interpolating rather than padding: sequences here run from 6 to 205 frames,
    and zero-padding a 6-frame sign to 32 would make five sixths of its window
    empty. Resampling keeps every window equally informative.
    """
    n = len(seq)
    if n == 0:
        return np.zeros((length, seq.shape[1]), dtype=np.float32)
    if n == 1:
        return np.repeat(seq, length, axis=0).astype(np.float32)
    src = np.linspace(0, n - 1, num=length)
    lo = np.floor(src).astype(int)
    hi = np.minimum(lo + 1, n - 1)
    w = (src - lo)[:, None]
    return ((1 - w) * seq[lo] + w * seq[hi]).astype(np.float32)


def extract(path: str, use_lips: bool = True, use_motion: bool = True,
            use_pose: bool = True) -> np.ndarray:
    """One sequence -> [T, F] float32.

    The flags exist so the ablation in `gislr_experiment.py` can measure each
    signal's contribution instead of asserting it.
    """
    df = pd.read_parquet(path, columns=["frame", "type", "landmark_index", "x", "y", "z"])

    left = _pivot(df, "left_hand", HAND_POINTS)
    right = _pivot(df, "right_hand", HAND_POINTS)
    pose = _pivot(df, "pose", 33)
    face = _pivot(df, "face", 468)

    hand, is_left = dominant_hand(left, right)

    # Mirror left-handed signers onto the right-handed convention. x is
    # normalised to the image, so 1 - x is the reflection. Without this the
    # model learns each sign twice from half the examples.
    if is_left:
        hand = hand.copy(); hand[:, :, 0] = 1.0 - hand[:, :, 0]
        pose = pose.copy(); pose[:, :, 0] = 1.0 - pose[:, :, 0]
        face = face.copy(); face[:, :, 0] = 1.0 - face[:, :, 0]

    # Keep only frames where the signing hand is visible. A frame with no hand
    # says nothing about which sign is being made.
    keep = _present(hand)
    if keep.sum() >= 4:
        hand, pose, face = hand[keep], pose[keep], face[keep]
    # else: too little signal to filter on — keep everything and let the
    # confidence gate downstream decide.

    hand = np.nan_to_num(hand)
    wrist = hand[:, 0, :]
    span = np.linalg.norm(hand - wrist[:, None, :], axis=2).max(axis=1)
    hand_n = _normalise_points(hand, wrist, span)

    hand_flat = hand_n.reshape(len(hand_n), -1)
    blocks = [hand_flat]

    if use_motion:
        # First difference of the normalised hand: how the shape is changing,
        # which is what separates signs that pass through the same handshape.
        # Prepending frame 0 makes the first row exactly zero — no motion is
        # knowable before the first frame, and inventing one would be a lie the
        # model would happily fit.
        motion = np.diff(hand_flat, axis=0, prepend=hand_flat[:1])
        blocks.append(motion)

    if use_pose:
        arm = np.nan_to_num(pose[:, list(POSE_ARM), :])
        mid = (arm[:, 0, :] + arm[:, 1, :]) / 2.0            # mid-shoulder
        width = np.linalg.norm(arm[:, 0, :] - arm[:, 1, :], axis=1)  # shoulder width
        blocks.append(_normalise_points(arm, mid, width).reshape(len(arm), -1))

    if use_lips:
        lips = np.nan_to_num(face[:, list(LIPS), :])
        centre = lips.mean(axis=1)
        scale = np.linalg.norm(lips - centre[:, None, :], axis=2).max(axis=1)
        # x and y only: lip depth is noise at this resolution.
        blocks.append(_normalise_points(lips, centre, scale)[:, :, :2].reshape(len(lips), -1))

    frames = np.concatenate(blocks, axis=1)
    return _resample(np.nan_to_num(frames))


def feature_width(use_lips: bool = True, use_motion: bool = True,
                  use_pose: bool = True) -> int:
    w = HAND_POINTS * 3
    if use_motion:
        w += HAND_POINTS * 3
    if use_pose:
        w += len(POSE_ARM) * 3
    if use_lips:
        w += len(LIPS) * 2
    return w
