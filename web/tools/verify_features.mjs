import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFrame, F } from '../src/features.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const fixturePath = path.join(HERE, '..', 'model', 'feature_parity.json');

if (!fs.existsSync(fixturePath)) {
  console.error('missing fixture. Run: python tools/export_feature_parity.py');
  process.exit(1);
}

const fx = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
if (fx.features !== F) {
  console.error(`fixture is ${fx.features} features wide, features.js says ${F}`);
  process.exit(1);
}

const num = (v) => (typeof v === 'string' ? Number(v) : v);
const pts = (a) => (a === null ? null : a.map((p) => ({ x: num(p.x), y: num(p.y), z: num(p.z) })));

let failed = 0;
let worst = 0;

for (const c of fx.cases) {
  const left = pts(c.left);
  const right = pts(c.right);
  const pose = pts(c.pose);
  const expected = c.expected.map(num);

  const hands = [];
  if (left) hands.push({ handedness: 'Left', landmarks: left });
  if (right) hands.push({ handedness: 'Right', landmarks: right });

  const got = buildFrame(hands, pose);

  let err = 0;
  let firstBad = -1;
  for (let i = 0; i < F; i++) {
    const d = Math.abs(got[i] - expected[i]);
    if (d > err) err = d;
    if (d > fx.tolerance && firstBad < 0) firstBad = i;
  }
  worst = Math.max(worst, err);

  const ok = err <= fx.tolerance;
  if (!ok) failed++;

  const block = firstBad < 0 ? '' :
    firstBad < 63 ? ' (left-hand block)' :
    firstBad < 126 ? ' (right-hand block)' : ' (pose block)';

  console.log(
    `  ${ok ? 'ok  ' : 'FAIL'}  ${c.name.padEnd(42)} max err ${err.toExponential(2)}` +
    (ok ? '' : `  first mismatch at index ${firstBad}${block}`)
  );
}

console.log(`\n${fx.cases.length} cases, tolerance ${fx.tolerance}, worst ${worst.toExponential(2)}`);
if (failed) {
  console.error(`${failed} case(s) FAILED — src/features.js does not agree with ml/features.py.`);
  process.exit(1);
}
console.log('PASS — src/features.js reproduces ml/features.py on every case.');
