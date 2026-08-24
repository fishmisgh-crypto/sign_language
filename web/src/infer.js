export async function loadModel(baseUrl = 'model/') {
  const manifest = await (await fetch(baseUrl + 'manifest.json')).json();
  const buf = await (await fetch(baseUrl + 'weights.bin')).arrayBuffer();
  const all = new Float32Array(buf);

  if (all.length !== manifest.float_count) {
    throw new Error(
      `weights.bin has ${all.length} floats, manifest expects ${manifest.float_count}`
    );
  }

  const W = {};
  for (const [name, spec] of Object.entries(manifest.weights)) {
    W[name] = all.subarray(spec.offset, spec.offset + spec.length);
  }

  return {
    labels: manifest.labels,
    numClasses: manifest.num_classes,
    timesteps: manifest.timesteps,
    features: manifest.features,
    W,
    predict(x) {
      return forward(W, x, manifest.timesteps, manifest.features, manifest.num_classes);
    },
  };
}

function sigmoid(v) {
  return 1 / (1 + Math.exp(-v));
}

function gru(x, mask, kernel, recurrent, bias, T, inDim, U, reverse, returnSequences,
             zeroOutputForMask, out) {
  const U3 = 3 * U;
  const h = new Float32Array(U);
  const hNew = new Float32Array(U);
  const mx = new Float32Array(U3);
  const mi = new Float32Array(U3);

  for (let step = 0; step < T; step++) {
    const t = reverse ? T - 1 - step : step;
    const xb = t * inDim;

    for (let j = 0; j < U3; j++) mx[j] = bias[j];
    for (let i = 0; i < inDim; i++) {
      const v = x[xb + i];
      if (v === 0) continue;
      const kb = i * U3;
      for (let j = 0; j < U3; j++) mx[j] += v * kernel[kb + j];
    }

    for (let j = 0; j < U3; j++) mi[j] = bias[U3 + j];
    for (let u = 0; u < U; u++) {
      const hv = h[u];
      if (hv === 0) continue;
      const rb = u * U3;
      for (let j = 0; j < U3; j++) mi[j] += hv * recurrent[rb + j];
    }

    for (let u = 0; u < U; u++) {
      const z = sigmoid(mx[u] + mi[u]);
      const r = sigmoid(mx[U + u] + mi[U + u]);
      const hh = Math.tanh(mx[2 * U + u] + r * mi[2 * U + u]);
      hNew[u] = z * h[u] + (1 - z) * hh;
    }

    if (mask[t]) h.set(hNew);

    if (returnSequences) {
      const ob = t * U;
      if (zeroOutputForMask && !mask[t]) out.fill(0, ob, ob + U);
      else out.set(h, ob);
    }
  }

  return returnSequences ? out : h;
}

export function forward(W, x, T, F, numClasses) {

  const mask = new Uint8Array(T);
  for (let t = 0; t < T; t++) {
    let any = 0;
    const b = t * F;
    for (let i = 0; i < F; i++) {
      if (x[b + i] !== 0) { any = 1; break; }
    }
    mask[t] = any;
  }

  const seq = new Float32Array(T * 256);
  const fw = new Float32Array(T * 128);
  const bw = new Float32Array(T * 128);

  gru(x, mask, W.fw_kernel, W.fw_recurrent, W.fw_bias, T, F, 128, false, true, true, fw);
  gru(x, mask, W.bw_kernel, W.bw_recurrent, W.bw_bias, T, F, 128, true, true, true, bw);

  for (let t = 0; t < T; t++) {
    seq.set(fw.subarray(t * 128, t * 128 + 128), t * 256);
    seq.set(bw.subarray(t * 128, t * 128 + 128), t * 256 + 128);
  }

  const h = gru(seq, mask, W.g2_kernel, W.g2_recurrent, W.g2_bias, T, 256, 64,
                false, false, false, null);

  const d = new Float32Array(64);
  for (let j = 0; j < 64; j++) {
    let s = W.d1_bias[j];
    for (let i = 0; i < 64; i++) s += h[i] * W.d1_kernel[i * 64 + j];
    d[j] = s > 0 ? s : 0;
  }

  const logits = new Float32Array(numClasses);
  for (let j = 0; j < numClasses; j++) {
    let s = W.d2_bias[j];
    for (let i = 0; i < 64; i++) s += d[i] * W.d2_kernel[i * numClasses + j];
    logits[j] = s;
  }

  let max = -Infinity;
  for (let j = 0; j < numClasses; j++) if (logits[j] > max) max = logits[j];
  let sum = 0;
  for (let j = 0; j < numClasses; j++) {
    logits[j] = Math.exp(logits[j] - max);
    sum += logits[j];
  }
  for (let j = 0; j < numClasses; j++) logits[j] /= sum;

  return logits;
}
