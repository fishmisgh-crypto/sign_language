from __future__ import annotations

from typing import Iterable, Mapping, Optional, Sequence

import numpy as np

import config

__all__ = [
    "normalize_hand",
    "normalize_pose",
    "pose_subset",
    "normalize_frame",
    "normalize_sequence",
    "assign_hands",
    "resample_indices",
    "resample_to_length",
    "build_input_window",
]

_DTYPE = np.float32

def normalize_hand(points: Optional[np.ndarray]) -> np.ndarray:

    if points is None:
        return np.zeros(config.HAND_FEATURES, dtype=_DTYPE)

    p = np.asarray(points, dtype=np.float64).reshape(config.NUM_LANDMARKS, config.NUM_COORDS)

    if not np.all(np.isfinite(p)):
        return np.zeros(config.HAND_FEATURES, dtype=_DTYPE)

    translated = p - p[config.WRIST_INDEX]

    norms = np.sqrt(np.sum(translated * translated, axis=1))
    scale = float(np.max(norms))

    if scale < config.SCALE_EPSILON:

        return np.zeros(config.HAND_FEATURES, dtype=_DTYPE)

    normalized = translated / scale

    return normalized.reshape(-1).astype(_DTYPE)

def pose_subset(points: Optional[np.ndarray]) -> Optional[np.ndarray]:

    if points is None:
        return None

    p = np.asarray(points, dtype=np.float64)
    if p.ndim == 1:
        if p.size == config.POSE_FEATURES:
            return p.reshape(config.NUM_POSE_LANDMARKS, config.NUM_COORDS)
        p = p.reshape(-1, config.NUM_COORDS)

    if p.shape == (config.NUM_POSE_LANDMARKS, config.NUM_COORDS):
        return p
    if p.shape[0] > max(config.POSE_LANDMARK_INDICES):
        return p[list(config.POSE_LANDMARK_INDICES), :]

    raise ValueError(
        "pose must be (33, 3) full BlazePose, (%d, 3) subset, or (%d,) flat; got %r"
        % (config.NUM_POSE_LANDMARKS, config.POSE_FEATURES, p.shape)
    )

def normalize_pose(points: Optional[np.ndarray]) -> np.ndarray:

    p = pose_subset(points)
    if p is None:
        return np.zeros(config.POSE_FEATURES, dtype=_DTYPE)

    if not np.all(np.isfinite(p)):
        return np.zeros(config.POSE_FEATURES, dtype=_DTYPE)

    left_shoulder = p[config.POSE_LEFT_SHOULDER]
    right_shoulder = p[config.POSE_RIGHT_SHOULDER]

    mid = (left_shoulder + right_shoulder) / 2.0
    translated = p - mid

    width = float(np.sqrt(np.sum((left_shoulder - right_shoulder) ** 2)))

    if width < config.SCALE_EPSILON:
        return np.zeros(config.POSE_FEATURES, dtype=_DTYPE)

    normalized = translated / width
    return normalized.reshape(-1).astype(_DTYPE)

def normalize_frame(
    left: Optional[np.ndarray],
    right: Optional[np.ndarray],
    pose: Optional[np.ndarray] = None,
) -> np.ndarray:

    frame = np.empty(config.F, dtype=_DTYPE)
    left_slice = slice(config.LEFT_HAND_OFFSET, config.LEFT_HAND_OFFSET + config.HAND_FEATURES)
    right_slice = slice(config.RIGHT_HAND_OFFSET, config.RIGHT_HAND_OFFSET + config.HAND_FEATURES)
    pose_slice = slice(config.POSE_OFFSET, config.POSE_OFFSET + config.POSE_FEATURES)
    frame[left_slice] = normalize_hand(left)
    frame[right_slice] = normalize_hand(right)
    frame[pose_slice] = normalize_pose(pose)
    return frame

def normalize_sequence(raw: np.ndarray) -> np.ndarray:

    raw = np.asarray(raw, dtype=np.float64)
    if raw.ndim != 2 or raw.shape[1] != config.F:
        raise ValueError("expected (n_frames, %d), got %r" % (config.F, raw.shape))

    n = raw.shape[0]
    out = np.zeros((n, config.F), dtype=_DTYPE)
    lo = config.LEFT_HAND_OFFSET
    ro = config.RIGHT_HAND_OFFSET
    po = config.POSE_OFFSET
    hf = config.HAND_FEATURES
    pf = config.POSE_FEATURES
    shape = (config.NUM_LANDMARKS, config.NUM_COORDS)
    pose_shape = (config.NUM_POSE_LANDMARKS, config.NUM_COORDS)
    for i in range(n):
        left = raw[i, lo:lo + hf].reshape(shape)
        right = raw[i, ro:ro + hf].reshape(shape)
        pose = raw[i, po:po + pf].reshape(pose_shape)
        out[i] = normalize_frame(left, right, pose)
    return out

def assign_hands(
    detections: Iterable[Mapping],
    pose: Optional[np.ndarray] = None,
) -> np.ndarray:

    frame = np.full(config.F, np.nan, dtype=np.float64)

    for det in detections:
        label = str(det["handedness"]).strip().lower()
        pts = np.asarray(det["landmarks"], dtype=np.float64).reshape(
            config.NUM_LANDMARKS, config.NUM_COORDS
        )

        if label == config.HANDEDNESS_LEFT:
            offset = config.LEFT_HAND_OFFSET
        elif label == config.HANDEDNESS_RIGHT:
            offset = config.RIGHT_HAND_OFFSET
        else:
            raise ValueError(
                "handedness must be 'Left' or 'Right', got %r. "
                "Never fall back to screen position -- see contract 3.5." % (det["handedness"],)
            )

        frame[offset:offset + config.HAND_FEATURES] = pts.reshape(-1)

    if pose is not None:
        subset = pose_subset(pose)
        frame[config.POSE_OFFSET:config.POSE_OFFSET + config.POSE_FEATURES] = subset.reshape(-1)

    return frame

def resample_indices(n: int, target: int = config.T) -> np.ndarray:

    if target < 1:
        raise ValueError("target must be >= 1")
    if target == 1:
        return np.zeros(1, dtype=np.int64)
    i = np.arange(target, dtype=np.int64)
    return (2 * i * (n - 1) + (target - 1)) // (2 * (target - 1))

def resample_to_length(seq: np.ndarray, target: int = config.T) -> np.ndarray:

    seq = np.asarray(seq, dtype=_DTYPE)
    if seq.ndim != 2 or seq.shape[1] != config.F:
        raise ValueError("expected (n_frames, %d), got %r" % (config.F, seq.shape))

    n = seq.shape[0]

    if n == target:
        return seq.astype(_DTYPE, copy=True)

    if n == 0:
        return np.zeros((target, config.F), dtype=_DTYPE)

    if n < target:
        out = np.zeros((target, config.F), dtype=_DTYPE)
        out[:n] = seq
        return out

    return seq[resample_indices(n, target)].astype(_DTYPE, copy=True)

def build_input_window(raw_frames: Sequence[np.ndarray], target: int = config.T) -> np.ndarray:

    if len(raw_frames) == 0:
        return np.zeros((1, target, config.F), dtype=_DTYPE)

    raw = np.stack([np.asarray(f, dtype=np.float64).reshape(config.F) for f in raw_frames])
    normalized = normalize_sequence(raw)
    window = resample_to_length(normalized, target)
    return window.reshape(1, target, config.F).astype(_DTYPE)
