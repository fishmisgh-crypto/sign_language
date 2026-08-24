import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { forward } from '../src/infer.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODEL = path.join(HERE, '..', 'model');

const manifest = JSON.parse(fs.readFileSync(path.join(MODEL, 'manifest.json'), 'utf8'));
const parity = JSON.parse(fs.readFileSync(path.join(MODEL, 'parity.json'), 'utf8'));

const raw = fs.readFileSync(path.join(MODEL, 'weights.bin'));
const all = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
if (all.length !== manifest.float_count) {
  console.error(`weights.bin has ${all.length} floats, manifest expects ${manifest.float_count}`);
  process.exit(1);
}

const W = {};
for (const [name, spec] of Object.entries(manifest.weights)) {
  W[name] = all.subarray(spec.offset, spec.offset + spec.length);
}

const { timesteps: T, features: F, num_classes: N, labels } = manifest;
console.log(`model: ${T} timesteps x ${F} features -> ${N} classes`);
console.log(`labels: ${labels.join(', ')}\n`);

let worst = 0;
let failed = 0;

parity.cases.forEach((c, i) => {
  const x = Float32Array.from(c.input);
  if (x.length !== T * F) {
    console.error(`case ${i}: input has ${x.length} floats, expected ${T * F}`);
    process.exit(1);
  }
  const got = forward(W, x, T, F, N);
  let err = 0;
  for (let j = 0; j < N; j++) err = Math.max(err, Math.abs(got[j] - c.expected[j]));
  worst = Math.max(worst, err);

  const gi = got.indexOf(Math.max(...got));
  const ei = c.expected.indexOf(Math.max(...c.expected));
  const argmaxOk = gi === ei;
  if (err > parity.tolerance || !argmaxOk) failed++;

  console.log(
    `  case ${i}: max abs err ${err.toExponential(3)}` +
    `  argmax js=${labels[gi]} keras=${labels[ei]} ${argmaxOk ? 'match' : 'MISMATCH'}`
  );
});

console.log(`\ntolerance ${parity.tolerance}, worst ${worst.toExponential(3)}`);
if (failed) {
  console.error(`${failed} case(s) FAILED — the browser would not reproduce the trained model.`);
  process.exit(1);
}
console.log('PASS — src/infer.js reproduces Keras on every fixture case.');
