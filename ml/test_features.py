from __future__ import annotations

import os
import sys

import numpy as np
import pytest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config
import features

def random_hand(seed: int, scale: float = 1.0, offset=(0.0, 0.0, 0.0)) -> np.ndarray:

    rng = np.random.default_rng(seed)
    pts = rng.standard_normal((config.NUM_LANDMARKS, config.NUM_COORDS)) * scale
    return pts + np.asarray(offset, dtype=np.float64)

def as_points(flat63: np.ndarray) -> np.ndarray:
    return np.asarray(flat63).reshape(config.NUM_LANDMARKS, config.NUM_COORDS)

def norms_of(flat63: np.ndarray) -> np.ndarray:
    return np.linalg.norm(as_points(flat63), axis=1)

def random_sequence(n_frames: int, seed: int = 0) -> np.ndarray:

    rng = np.random.default_rng(seed)
    return rng.standard_normal((n_frames, config.F))

def random_pose(seed: int, scale: float = 1.0, offset=(0.0, 0.0, 0.0),
                full: bool = False) -> np.ndarray:

    rng = np.random.default_rng(seed)
    n = 33 if full else config.NUM_POSE_LANDMARKS
    pts = rng.standard_normal((n, config.NUM_COORDS)) * scale
    li = 11 if full else config.POSE_LEFT_SHOULDER
    ri = 12 if full else config.POSE_RIGHT_SHOULDER
    pts[li] = np.array([-0.18, 0.0, 0.0]) * scale
    pts[ri] = np.array([0.18, 0.0, 0.0]) * scale
    return pts + np.asarray(offset, dtype=np.float64)

def as_pose_points(flat27: np.ndarray) -> np.ndarray:
    return np.asarray(flat27).reshape(config.NUM_POSE_LANDMARKS, config.NUM_COORDS)

def pose_block(frame: np.ndarray) -> np.ndarray:
    return np.asarray(frame)[config.POSE_OFFSET:config.POSE_OFFSET + config.POSE_FEATURES]

def hand_blocks(frame: np.ndarray) -> np.ndarray:
    return np.asarray(frame)[:2 * config.HAND_FEATURES]

class TestTranslate:

    @pytest.mark.parametrize("seed", [0, 1, 2, 3, 4])
    def test_wrist_lands_exactly_at_origin(self, seed):

        out = features.normalize_hand(random_hand(seed, scale=0.3, offset=(5.0, -2.0, 0.7)))
        wrist = as_points(out)[config.WRIST_INDEX]
        assert wrist.tolist() == [0.0, 0.0, 0.0]

    def test_translation_invariance(self):

        hand = random_hand(7, scale=0.2)
        a = features.normalize_hand(hand)
        b = features.normalize_hand(hand + np.array([10.0, -4.0, 3.5]))
        np.testing.assert_allclose(a, b, atol=1e-6)

    def test_wrist_of_a_hand_does_not_move_the_other_hand(self):

        left = random_hand(11, scale=0.2, offset=(0.9, 0.1, 0.0))
        right = random_hand(12, scale=0.2, offset=(-0.4, 0.6, 0.0))
        frame = features.normalize_frame(left, right)

        left_only = features.normalize_frame(left, None)
        right_only = features.normalize_frame(None, right)

        lo, ro, hf = config.LEFT_HAND_OFFSET, config.RIGHT_HAND_OFFSET, config.HAND_FEATURES
        np.testing.assert_array_equal(frame[lo:lo + hf], left_only[lo:lo + hf])
        np.testing.assert_array_equal(frame[ro:ro + hf], right_only[ro:ro + hf])

class TestScale:

    @pytest.mark.parametrize("seed", [0, 1, 2, 3, 4])
    def test_max_norm_is_exactly_one(self, seed):

        out = features.normalize_hand(random_hand(seed, scale=0.4, offset=(1.0, 1.0, 1.0)))
        assert np.max(norms_of(out)) == pytest.approx(1.0, abs=1e-6)

    @pytest.mark.parametrize("seed", [0, 1, 2])
    def test_no_point_exceeds_unit_norm(self, seed):
        out = features.normalize_hand(random_hand(seed, scale=2.0))
        assert np.max(norms_of(out)) <= 1.0 + 1e-6

    def test_scale_invariance_near_and_far(self):

        hand = random_hand(21, scale=1.0)
        near = features.normalize_hand(hand * 3.0)
        far = features.normalize_hand(hand * 0.25)
        np.testing.assert_allclose(near, far, atol=1e-6)

    def test_scale_uses_euclidean_norm_over_xyz_not_per_axis(self):

        pts = np.zeros((config.NUM_LANDMARKS, config.NUM_COORDS))
        pts[:, 2] = np.linspace(0.0, 0.5, config.NUM_LANDMARKS)
        out = features.normalize_hand(pts)
        assert np.max(norms_of(out)) == pytest.approx(1.0, abs=1e-6)
        assert as_points(out)[-1][2] == pytest.approx(1.0, abs=1e-6)

    def test_z_is_scaled_by_the_same_divisor_as_x_and_y(self):

        hand = random_hand(31, scale=0.3)
        out = as_points(features.normalize_hand(hand))
        translated = hand - hand[config.WRIST_INDEX]
        s = np.max(np.linalg.norm(translated, axis=1))
        np.testing.assert_allclose(out, translated / s, atol=1e-6)

class TestMissingAndDegenerate:

    def test_missing_hand_is_63_zeros(self):

        out = features.normalize_hand(None)
        assert out.shape == (config.HAND_FEATURES,)
        assert out.dtype == np.float32
        assert np.all(out == 0.0)

    def test_nan_hand_is_63_zeros(self):

        out = features.normalize_hand(np.full((config.NUM_LANDMARKS, config.NUM_COORDS), np.nan))
        assert np.all(out == 0.0)
        assert np.all(np.isfinite(out))

    def test_degenerate_hand_is_missing_not_nan(self):

        pts = np.tile(np.array([0.42, -0.17, 0.03]), (config.NUM_LANDMARKS, 1))
        out = features.normalize_hand(pts)
        assert np.all(np.isfinite(out)), "degenerate hand produced non-finite values"
        assert not np.any(np.isnan(out)), "degenerate hand produced NaN"
        assert np.all(out == 0.0), "degenerate hand must be all zeros"

    def test_hand_just_below_epsilon_is_treated_as_missing(self):

        pts = np.zeros((config.NUM_LANDMARKS, config.NUM_COORDS))
        pts[5, 0] = config.SCALE_EPSILON / 2.0
        out = features.normalize_hand(pts)
        assert np.all(out == 0.0)

    def test_hand_just_above_epsilon_is_normalized(self):

        pts = np.zeros((config.NUM_LANDMARKS, config.NUM_COORDS))
        pts[5, 0] = config.SCALE_EPSILON * 10.0
        out = features.normalize_hand(pts)
        assert np.max(norms_of(out)) == pytest.approx(1.0, abs=1e-6)

    def test_frame_with_neither_hand_is_all_zero_padding(self):

        frame = features.normalize_frame(None, None)
        assert frame.shape == (config.F,)
        assert np.all(frame == 0.0)

    def test_one_hand_present_zeroes_only_the_other_block(self):
        frame = features.normalize_frame(random_hand(3, scale=0.2), None)
        lo, ro, hf = config.LEFT_HAND_OFFSET, config.RIGHT_HAND_OFFSET, config.HAND_FEATURES
        assert np.any(frame[lo:lo + hf] != 0.0)
        assert np.all(frame[ro:ro + hf] == 0.0)

class TestLayout:

    def test_frame_is_full_width_float32(self):
        frame = features.normalize_frame(random_hand(1), random_hand(2))
        assert frame.shape == (config.F,)
        assert frame.dtype == np.float32

    def test_landmark_i_occupies_3i_3i_plus_1_3i_plus_2(self):

        left = random_hand(41, scale=0.3)
        right = random_hand(42, scale=0.3)
        frame = features.normalize_frame(left, right)

        expect_left = features.normalize_hand(left)
        expect_right = features.normalize_hand(right)

        for i in range(config.NUM_LANDMARKS):
            np.testing.assert_array_equal(
                frame[config.LEFT_HAND_OFFSET + 3 * i: config.LEFT_HAND_OFFSET + 3 * i + 3],
                expect_left[3 * i: 3 * i + 3],
            )
            np.testing.assert_array_equal(
                frame[config.RIGHT_HAND_OFFSET + 3 * i: config.RIGHT_HAND_OFFSET + 3 * i + 3],
                expect_right[3 * i: 3 * i + 3],
            )

    def test_left_block_is_0_to_62_and_right_is_63_to_125(self):

        assert config.LEFT_HAND_OFFSET == 0
        assert config.RIGHT_HAND_OFFSET == 63
        assert config.HAND_FEATURES == 63
        assert config.F == 153

class TestHandedness:

    def test_assignment_follows_the_handedness_label_not_screen_position(self):

        left_pts = random_hand(51, scale=0.1, offset=(0.95, 0.5, 0.0))
        right_pts = random_hand(52, scale=0.1, offset=(0.05, 0.5, 0.0))

        raw = features.assign_hands([
            {"handedness": "Left", "landmarks": left_pts},
            {"handedness": "Right", "landmarks": right_pts},
        ])

        lo, ro, hf = config.LEFT_HAND_OFFSET, config.RIGHT_HAND_OFFSET, config.HAND_FEATURES
        np.testing.assert_allclose(raw[lo:lo + hf], left_pts.reshape(-1))
        np.testing.assert_allclose(raw[ro:ro + hf], right_pts.reshape(-1))

    def test_handedness_label_is_case_insensitive(self):
        pts = random_hand(53, scale=0.1)
        for label in ("Left", "left", "LEFT", " Left "):
            raw = features.assign_hands([{"handedness": label, "landmarks": pts}])
            assert np.all(np.isfinite(raw[:config.HAND_FEATURES]))

    def test_undetected_hand_is_nan_in_raw_then_zeros_after_normalize(self):
        pts = random_hand(54, scale=0.2)
        raw = features.assign_hands([{"handedness": "Right", "landmarks": pts}])
        assert np.all(np.isnan(raw[:config.HAND_FEATURES]))

        frame = features.normalize_sequence(raw.reshape(1, config.F))[0]
        assert np.all(frame[:config.HAND_FEATURES] == 0.0)
        assert np.any(frame[config.RIGHT_HAND_OFFSET:] != 0.0)

    def test_unknown_handedness_raises_rather_than_guessing(self):
        with pytest.raises(ValueError):
            features.assign_hands([{"handedness": "Unknown", "landmarks": random_hand(55)}])

    def test_no_detections_gives_an_all_zero_normalized_frame(self):
        raw = features.assign_hands([])
        frame = features.normalize_sequence(raw.reshape(1, config.F))[0]
        assert np.all(frame == 0.0)

class TestResample:

    def test_ten_frames_resamples_to_exactly_32(self):
        out = features.resample_to_length(random_sequence(10, seed=1))
        assert out.shape == (config.T, config.F)

    def test_hundred_frames_resamples_to_exactly_32(self):
        out = features.resample_to_length(random_sequence(100, seed=2))
        assert out.shape == (config.T, config.F)

    @pytest.mark.parametrize("n", [1, 2, 5, 10, 31, 32, 33, 47, 100, 250, 1000])
    def test_any_input_length_yields_exactly_32(self, n):
        out = features.resample_to_length(random_sequence(n, seed=n))
        assert out.shape == (config.T, config.F)

    def test_short_sequence_is_zero_padded_at_the_end(self):

        seq = np.ones((10, config.F), dtype=np.float32)
        out = features.resample_to_length(seq)
        np.testing.assert_array_equal(out[:10], seq)
        assert np.all(out[10:] == 0.0)

    def test_exactly_32_is_returned_unchanged(self):
        seq = random_sequence(32, seed=3).astype(np.float32)
        np.testing.assert_array_equal(features.resample_to_length(seq), seq)

    def test_zero_frames_gives_an_all_zero_window(self):
        out = features.resample_to_length(np.zeros((0, config.F), dtype=np.float32))
        assert out.shape == (config.T, config.F)
        assert np.all(out == 0.0)

    def test_subsample_indices_are_monotonic_and_span_the_window(self):

        for n in (33, 47, 100, 601):
            idx = features.resample_indices(n)
            assert len(idx) == config.T
            assert idx[0] == 0
            assert idx[-1] == n - 1
            assert np.all(np.diff(idx) >= 0)
            assert np.all(idx < n)

    def test_subsample_index_values_are_pinned(self):

        assert features.resample_indices(100).tolist() == [
            0, 3, 6, 10, 13, 16, 19, 22, 26, 29, 32, 35, 38, 42, 45, 48,
            51, 54, 57, 61, 64, 67, 70, 73, 77, 80, 83, 86, 89, 93, 96, 99,
        ]
        assert features.resample_indices(64).tolist() == [
            0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30,
            33, 35, 37, 39, 41, 43, 45, 47, 49, 51, 53, 55, 57, 59, 61, 63,
        ]

    def test_resample_is_deterministic(self):
        seq = random_sequence(87, seed=9).astype(np.float32)
        np.testing.assert_array_equal(
            features.resample_to_length(seq), features.resample_to_length(seq)
        )

    def test_normalize_then_resample_equals_resample_then_normalize(self):

        raw = random_sequence(75, seed=13)
        a = features.resample_to_length(features.normalize_sequence(raw))
        idx = features.resample_indices(75)
        b = features.normalize_sequence(raw[idx])
        np.testing.assert_allclose(a, b, atol=0.0)

class TestBuildInputWindow:

    def test_produces_the_contract_input_tensor(self):
        rng = np.random.default_rng(77)
        frames = []
        for _ in range(45):
            frames.append(features.assign_hands([
                {"handedness": "Left", "landmarks": rng.standard_normal((21, 3)) * 0.2},
                {"handedness": "Right", "landmarks": rng.standard_normal((21, 3)) * 0.2},
            ]))
        window = features.build_input_window(frames)
        assert window.shape == (1, config.T, config.F)
        assert window.dtype == np.float32
        assert np.all(np.isfinite(window))

    def test_empty_capture_gives_a_fully_masked_window(self):
        window = features.build_input_window([])
        assert window.shape == (1, config.T, config.F)
        assert np.all(window == 0.0)

    def test_every_nonempty_frame_has_max_norm_one_per_present_hand(self):
        rng = np.random.default_rng(78)
        frames = [
            features.assign_hands([{"handedness": "Right", "landmarks": rng.standard_normal((21, 3))}])
            for _ in range(40)
        ]
        window = features.build_input_window(frames)[0]
        for t in range(config.T):

            right = window[t, config.RIGHT_HAND_OFFSET:
                           config.RIGHT_HAND_OFFSET + config.HAND_FEATURES]
            assert np.max(norms_of(right)) == pytest.approx(1.0, abs=1e-5)
            assert np.all(window[t, :config.HAND_FEATURES] == 0.0)

    def test_missing_frames_stay_maskable_end_to_end(self):

        rng = np.random.default_rng(79)
        frames = []
        for i in range(12):
            if i % 3 == 0:
                frames.append(features.assign_hands([]))
            else:
                frames.append(features.assign_hands([
                    {"handedness": "Left", "landmarks": rng.standard_normal((21, 3))}
                ]))
        window = features.build_input_window(frames)[0]
        assert np.all(window[12:] == 0.0)
        assert np.all(window[0] == 0.0)
        assert np.any(window[1] != 0.0)

class TestPoseTranslate:

    @pytest.mark.parametrize("seed", [0, 1, 2, 3, 4])
    def test_mid_shoulder_lands_at_origin(self, seed):

        out = as_pose_points(
            features.normalize_pose(random_pose(seed, scale=0.4, offset=(0.5, 0.5, 0.1)))
        )
        mid = (out[config.POSE_LEFT_SHOULDER] + out[config.POSE_RIGHT_SHOULDER]) / 2.0
        np.testing.assert_allclose(mid, [0.0, 0.0, 0.0], atol=1e-6)

    def test_no_single_pose_landmark_is_forced_to_the_origin(self):

        out = as_pose_points(features.normalize_pose(random_pose(6, scale=0.4)))
        assert not np.any(np.all(np.abs(out) < 1e-9, axis=1)), \
            "a pose landmark sits exactly at the origin -- wrong anchor?"

    @pytest.mark.parametrize("seed", [0, 1, 2])
    def test_pose_translation_invariance(self, seed):

        pose = random_pose(seed, scale=0.3)
        a = features.normalize_pose(pose)
        b = features.normalize_pose(pose + np.array([0.4, -0.25, 1.7]))
        np.testing.assert_allclose(a, b, atol=1e-6)

class TestPoseScale:

    @pytest.mark.parametrize("seed", [0, 1, 2, 3, 4])
    def test_shoulder_width_normalizes_to_one(self, seed):

        out = as_pose_points(features.normalize_pose(random_pose(seed, scale=0.6)))
        width = np.linalg.norm(out[config.POSE_LEFT_SHOULDER] - out[config.POSE_RIGHT_SHOULDER])
        assert width == pytest.approx(1.0, abs=1e-6)

    def test_pose_scale_invariance_near_and_far(self):

        pose = random_pose(9, scale=1.0)
        near = features.normalize_pose(pose * 4.0)
        far = features.normalize_pose(pose * 0.2)
        np.testing.assert_allclose(near, far, atol=1e-6)

    def test_pose_max_norm_is_not_forced_to_one(self):

        out = as_pose_points(features.normalize_pose(random_pose(10, scale=0.5)))
        assert np.max(np.linalg.norm(out, axis=1)) > 1.0 + 1e-6

    def test_pose_z_is_scaled_by_the_same_divisor_as_x_and_y(self):

        pose = random_pose(11, scale=0.35)
        out = as_pose_points(features.normalize_pose(pose))
        mid = (pose[config.POSE_LEFT_SHOULDER] + pose[config.POSE_RIGHT_SHOULDER]) / 2.0
        w = np.linalg.norm(pose[config.POSE_LEFT_SHOULDER] - pose[config.POSE_RIGHT_SHOULDER])
        np.testing.assert_allclose(out, (pose - mid) / w, atol=1e-6)

    def test_pose_z_is_not_dropped(self):
        pose = random_pose(12, scale=0.3)
        pose[:, 2] += np.linspace(0.0, 0.9, config.NUM_POSE_LANDMARKS)
        out = as_pose_points(features.normalize_pose(pose))
        assert np.any(np.abs(out[:, 2]) > 1e-6)

    def test_pinned_pose_values_for_the_dart_port(self):

        pose = np.zeros((config.NUM_POSE_LANDMARKS, config.NUM_COORDS))
        pose[0] = [0.5, 0.3, 0.1]
        pose[config.POSE_LEFT_SHOULDER] = [0.4, 0.5, 0.0]
        pose[config.POSE_RIGHT_SHOULDER] = [0.6, 0.5, 0.0]
        pose[7] = [0.45, 0.9, 0.0]
        pose[8] = [0.55, 0.9, 0.0]
        out = as_pose_points(features.normalize_pose(pose))

        np.testing.assert_allclose(out[0], [0.0, -1.0, 0.5], atol=1e-6)
        np.testing.assert_allclose(out[config.POSE_LEFT_SHOULDER], [-0.5, 0.0, 0.0], atol=1e-6)
        np.testing.assert_allclose(out[config.POSE_RIGHT_SHOULDER], [0.5, 0.0, 0.0], atol=1e-6)
        np.testing.assert_allclose(out[7], [-0.25, 2.0, 0.0], atol=1e-6)
        np.testing.assert_allclose(out[8], [0.25, 2.0, 0.0], atol=1e-6)

class TestPoseMissingAndDegenerate:

    def test_missing_pose_is_27_zeros(self):

        out = features.normalize_pose(None)
        assert out.shape == (config.POSE_FEATURES,)
        assert out.dtype == np.float32
        assert np.all(out == 0.0)

    def test_nan_pose_is_27_zeros(self):

        out = features.normalize_pose(
            np.full((config.NUM_POSE_LANDMARKS, config.NUM_COORDS), np.nan)
        )
        assert np.all(out == 0.0)
        assert np.all(np.isfinite(out))

    def test_degenerate_pose_is_missing_not_nan(self):

        pose = random_pose(13, scale=0.3)
        pose[config.POSE_LEFT_SHOULDER] = pose[config.POSE_RIGHT_SHOULDER] = [0.5, 0.5, 0.0]
        out = features.normalize_pose(pose)
        assert np.all(np.isfinite(out)), "degenerate pose produced non-finite values"
        assert not np.any(np.isnan(out)), "degenerate pose produced NaN"
        assert np.all(out == 0.0), "degenerate pose must be all zeros"

    def test_pose_just_below_epsilon_is_treated_as_missing(self):
        pose = random_pose(14, scale=0.3)
        pose[config.POSE_LEFT_SHOULDER] = [0.5, 0.5, 0.0]
        pose[config.POSE_RIGHT_SHOULDER] = [0.5 + config.SCALE_EPSILON / 2.0, 0.5, 0.0]
        assert np.all(features.normalize_pose(pose) == 0.0)

    def test_pose_just_above_epsilon_is_normalized(self):
        pose = np.zeros((config.NUM_POSE_LANDMARKS, config.NUM_COORDS))
        pose[config.POSE_LEFT_SHOULDER] = [0.0, 0.0, 0.0]
        pose[config.POSE_RIGHT_SHOULDER] = [config.SCALE_EPSILON * 10.0, 0.0, 0.0]
        out = as_pose_points(features.normalize_pose(pose))
        width = np.linalg.norm(out[config.POSE_LEFT_SHOULDER] - out[config.POSE_RIGHT_SHOULDER])
        assert width == pytest.approx(1.0, abs=1e-6)
        assert np.all(np.isfinite(out))

    def test_frame_with_nothing_detected_is_all_zero_padding(self):

        frame = features.normalize_frame(None, None, None)
        assert frame.shape == (config.F,)
        assert np.all(frame == 0.0)

    def test_pose_only_frame_is_not_padding(self):

        frame = features.normalize_frame(None, None, random_pose(15, scale=0.3))
        assert np.all(hand_blocks(frame) == 0.0)
        assert np.any(pose_block(frame) != 0.0)

class TestBlockIndependence:

    def test_pose_does_not_change_the_hand_blocks(self):

        left, right = random_hand(61, scale=0.2), random_hand(62, scale=0.2)
        without = features.normalize_frame(left, right)
        with_pose = features.normalize_frame(left, right, random_pose(63, scale=0.3))
        np.testing.assert_array_equal(hand_blocks(without), hand_blocks(with_pose))
        np.testing.assert_array_equal(
            hand_blocks(with_pose),
            np.concatenate([features.normalize_hand(left), features.normalize_hand(right)]),
        )

    def test_hands_do_not_change_the_pose_block(self):
        pose = random_pose(64, scale=0.3)
        alone = features.normalize_frame(None, None, pose)
        together = features.normalize_frame(random_hand(65), random_hand(66), pose)
        np.testing.assert_array_equal(pose_block(alone), pose_block(together))
        np.testing.assert_array_equal(pose_block(alone), features.normalize_pose(pose))

    def test_moving_the_body_does_not_rescale_the_hands(self):

        left = random_hand(67, scale=0.2)
        a = features.normalize_frame(left, None, random_pose(68, scale=0.2))
        b = features.normalize_frame(left, None, random_pose(68, scale=2.0))
        np.testing.assert_array_equal(hand_blocks(a), hand_blocks(b))

    def test_pose_and_hand_transforms_disagree_on_the_same_points(self):

        pts = random_pose(69, scale=0.3)
        as_pose = features.normalize_pose(pts)
        padded = np.zeros((config.NUM_LANDMARKS, config.NUM_COORDS))
        padded[:config.NUM_POSE_LANDMARKS] = pts
        as_hand = features.normalize_hand(padded)[:config.POSE_FEATURES]
        assert not np.allclose(as_pose, as_hand, atol=1e-4)

class TestPoseLayout:

    def test_pose_block_is_126_to_152(self):

        assert config.POSE_OFFSET == 126
        assert config.POSE_FEATURES == 27
        assert config.NUM_POSE_LANDMARKS == 9
        assert config.POSE_OFFSET + config.POSE_FEATURES == config.F == 153

    def test_pose_subset_indices_are_the_contract_order(self):

        assert tuple(config.POSE_LANDMARK_INDICES) == (0, 11, 12, 13, 14, 15, 16, 23, 24)
        assert config.POSE_LEFT_SHOULDER == 1
        assert config.POSE_RIGHT_SHOULDER == 2

    def test_full_frame_is_153_wide_with_blocks_in_contract_order(self):
        left, right = random_hand(71, scale=0.3), random_hand(72, scale=0.3)
        pose = random_pose(73, scale=0.3, full=True)
        frame = features.normalize_frame(left, right, pose)

        assert frame.shape == (153,)
        assert frame.dtype == np.float32
        lo, ro, po = config.LEFT_HAND_OFFSET, config.RIGHT_HAND_OFFSET, config.POSE_OFFSET
        hf, pf = config.HAND_FEATURES, config.POSE_FEATURES
        np.testing.assert_array_equal(frame[lo:lo + hf], features.normalize_hand(left))
        np.testing.assert_array_equal(frame[ro:ro + hf], features.normalize_hand(right))
        np.testing.assert_array_equal(frame[po:po + pf], features.normalize_pose(pose))

    def test_pose_landmark_i_occupies_3i_3i_plus_1_3i_plus_2(self):
        pose = random_pose(74, scale=0.3)
        frame = features.normalize_frame(None, None, pose)
        expect = features.normalize_pose(pose)
        for i in range(config.NUM_POSE_LANDMARKS):
            np.testing.assert_array_equal(
                frame[config.POSE_OFFSET + 3 * i: config.POSE_OFFSET + 3 * i + 3],
                expect[3 * i: 3 * i + 3],
            )

    def test_pose_subset_selects_the_right_rows_of_a_33_point_pose(self):

        full = np.arange(33 * 3, dtype=np.float64).reshape(33, 3)
        subset = features.pose_subset(full)
        assert subset.shape == (config.NUM_POSE_LANDMARKS, config.NUM_COORDS)
        for slot, bp in enumerate(config.POSE_LANDMARK_INDICES):
            np.testing.assert_array_equal(subset[slot], full[bp])

    def test_pose_subset_accepts_an_already_subset_pose_unchanged(self):
        nine = random_pose(75, scale=0.3)
        np.testing.assert_array_equal(features.pose_subset(nine), nine)
        np.testing.assert_array_equal(
            features.pose_subset(nine.reshape(-1)), nine
        )

    def test_full_and_subset_pose_normalize_identically(self):
        full = random_pose(76, scale=0.3, full=True)
        subset = full[list(config.POSE_LANDMARK_INDICES)]
        np.testing.assert_array_equal(
            features.normalize_pose(full), features.normalize_pose(subset)
        )

    def test_pose_subset_rejects_an_unusable_shape(self):
        with pytest.raises(ValueError):
            features.pose_subset(np.zeros((5, 3)))

class TestPoseInSequenceAndWindow:

    def test_assign_hands_places_raw_pose_and_leaves_it_nan_when_absent(self):
        pose = random_pose(81, scale=0.3, full=True)
        raw = features.assign_hands(
            [{"handedness": "Right", "landmarks": random_hand(82, scale=0.2)}], pose=pose
        )
        assert raw.shape == (config.F,)
        expect = pose[list(config.POSE_LANDMARK_INDICES)].reshape(-1)
        np.testing.assert_allclose(pose_block(raw), expect)

        raw_nopose = features.assign_hands(
            [{"handedness": "Right", "landmarks": random_hand(82, scale=0.2)}]
        )
        assert np.all(np.isnan(pose_block(raw_nopose)))

    def test_v1_call_sites_still_work_and_get_a_zeroed_pose_block(self):

        raw = features.assign_hands([{"handedness": "Left", "landmarks": random_hand(83)}])
        frame = features.normalize_sequence(raw.reshape(1, config.F))[0]
        assert np.all(pose_block(frame) == 0.0)
        assert np.any(frame[:config.HAND_FEATURES] != 0.0)

    def test_normalize_sequence_normalizes_the_pose_block_per_frame(self):
        rng = np.random.default_rng(84)
        raw = np.stack([
            features.assign_hands([], pose=random_pose(90 + i, scale=0.3, offset=(rng.random(), 0.0, 0.0)))
            for i in range(5)
        ])
        out = features.normalize_sequence(raw)
        assert out.shape == (5, config.F)
        for t in range(5):
            p = as_pose_points(pose_block(out[t]))
            width = np.linalg.norm(p[config.POSE_LEFT_SHOULDER] - p[config.POSE_RIGHT_SHOULDER])
            assert width == pytest.approx(1.0, abs=1e-5)

    def test_build_input_window_with_pose_is_1_by_32_by_153(self):
        rng = np.random.default_rng(85)
        frames = []
        for i in range(40):
            frames.append(features.assign_hands(
                [
                    {"handedness": "Left", "landmarks": rng.standard_normal((21, 3)) * 0.2},
                    {"handedness": "Right", "landmarks": rng.standard_normal((21, 3)) * 0.2},
                ],
                pose=random_pose(100 + i, scale=0.3, full=True),
            ))
        window = features.build_input_window(frames)
        assert window.shape == (1, config.T, config.F)
        assert window.dtype == np.float32
        assert np.all(np.isfinite(window))
        assert np.any(window[0, :, config.POSE_OFFSET:] != 0.0)

    def test_pose_survives_resampling_unchanged_per_frame(self):

        raw = np.stack([
            features.assign_hands([], pose=random_pose(200 + i, scale=0.3)) for i in range(75)
        ])
        a = features.resample_to_length(features.normalize_sequence(raw))
        idx = features.resample_indices(75)
        b = features.normalize_sequence(raw[idx])
        np.testing.assert_allclose(a, b, atol=0.0)

if __name__ == "__main__":
    raise SystemExit(pytest.main([__file__, "-v"]))
