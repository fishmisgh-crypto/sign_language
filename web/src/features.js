export const T = 32;
export const F = 153;
export const NUM_LANDMARKS = 21;
export const NUM_COORDS = 3;
export const HAND_FEATURES = 63;
export const LEFT_HAND_OFFSET = 0;
export const RIGHT_HAND_OFFSET = 63;
export const POSE_OFFSET = 126;
export const POSE_FEATURES = 27;
export const SCALE_EPSILON = 1e-6;

export const POSE_LANDMARK_INDICES = [0, 11, 12, 13, 14, 15, 16, 23, 24];
const POSE_LEFT_SHOULDER = 1;
const POSE_RIGHT_SHOULDER = 2;

export function normalizeHand(points, out, offset) {
  if (!points || points.length !== NUM_LANDMARKS) {
    out.fill(0, offset, offset + HAND_FEATURES);
    return;
  }

  for (let i = 0; i < NUM_LANDMARKS; i++) {
    const p = points[i];
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) {
      out.fill(0, offset, offset + HAND_FEATURES);
      return;
    }
  }

  const wx = points[0].x, wy = points[0].y, wz = points[0].z;

  let scale = 0;
  for (let i = 0; i < NUM_LANDMARKS; i++) {
    const dx = points[i].x - wx, dy = points[i].y - wy, dz = points[i].z - wz;
    const n = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (n > scale) scale = n;
  }

  if (scale < SCALE_EPSILON) {

    out.fill(0, offset, offset + HAND_FEATURES);
    return;
  }

  for (let i = 0; i < NUM_LANDMARKS; i++) {
    const b = offset + i * NUM_COORDS;
    out[b]     = (points[i].x - wx) / scale;
    out[b + 1] = (points[i].y - wy) / scale;
    out[b + 2] = (points[i].z - wz) / scale;
  }
}

export function normalizePose(pose, out, offset) {
  if (!pose || pose.length <= 24) {
    out.fill(0, offset, offset + POSE_FEATURES);
    return;
  }

  const sub = new Array(9);
  for (let s = 0; s < 9; s++) {
    const p = pose[POSE_LANDMARK_INDICES[s]];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) {
      out.fill(0, offset, offset + POSE_FEATURES);
      return;
    }
    sub[s] = p;
  }

  const ls = sub[POSE_LEFT_SHOULDER];
  const rs = sub[POSE_RIGHT_SHOULDER];

  const sx = ls.x - rs.x, sy = ls.y - rs.y, sz = ls.z - rs.z;
  const width = Math.sqrt(sx * sx + sy * sy + sz * sz);

  if (width < SCALE_EPSILON) {

    out.fill(0, offset, offset + POSE_FEATURES);
    return;
  }

  const mx = (ls.x + rs.x) / 2, my = (ls.y + rs.y) / 2, mz = (ls.z + rs.z) / 2;

  for (let s = 0; s < 9; s++) {
    const b = offset + s * NUM_COORDS;
    out[b]     = (sub[s].x - mx) / width;
    out[b + 1] = (sub[s].y - my) / width;
    out[b + 2] = (sub[s].z - mz) / width;
  }
}

export function buildFrame(hands, pose) {
  const frame = new Float32Array(F);

  let left = null;
  let right = null;
  for (const h of hands || []) {
    const label = String(h.handedness || '').trim().toLowerCase();

    if (label === 'left') left = h.landmarks;
    else if (label === 'right') right = h.landmarks;

  }

  normalizeHand(left, frame, LEFT_HAND_OFFSET);
  normalizeHand(right, frame, RIGHT_HAND_OFFSET);
  normalizePose(pose, frame, POSE_OFFSET);
  return frame;
}

export function isEmptyFrame(frame) {
  for (let i = 0; i < frame.length; i++) if (frame[i] !== 0) return false;
  return true;
}

export function resampleIndices(n, target = T) {
  if (target === 1) return [0];
  const idx = new Array(target);
  for (let i = 0; i < target; i++) {
    idx[i] = Math.floor((2 * i * (n - 1) + (target - 1)) / (2 * (target - 1)));
  }
  return idx;
}

export function buildInputWindow(frames, target = T) {
  const out = new Float32Array(target * F);
  const n = frames.length;
  if (n === 0) return out;

  if (n <= target) {
    for (let i = 0; i < n; i++) out.set(frames[i], i * F);
    return out;
  }

  const idx = resampleIndices(n, target);
  for (let i = 0; i < target; i++) out.set(frames[idx[i]], i * F);
  return out;
}
