import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.dirname(HERE);
const PKG = path.join(WEB, 'node_modules', '@mediapipe', 'tasks-vision');
const VENDOR = path.join(WEB, 'vendor');
const WASM_OUT = path.join(VENDOR, 'wasm');
const MODELS_OUT = path.join(VENDOR, 'models');

const MODELS = [
  {
    name: 'hand_landmarker.task',
    url: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    bytes: 7819105,
  },
  {
    name: 'pose_landmarker_lite.task',
    url: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    bytes: 5777746,
  },
];

const WASM_FILES = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm'];

const mb = (n) => (n / 1e6).toFixed(2) + ' MB';

function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  console.log(`  copied  ${path.basename(to)}  (${mb(fs.statSync(to).size)})`);
}

async function download(url, dest, expectedBytes) {
  if (fs.existsSync(dest) && fs.statSync(dest).size === expectedBytes) {
    console.log(`  cached  ${path.basename(dest)}  (${mb(expectedBytes)})`);
    return;
  }
  process.stdout.write(`  fetch   ${path.basename(dest)} ...`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (expectedBytes && buf.length !== expectedBytes) {
    throw new Error(`size mismatch for ${url}: got ${buf.length}, expected ${expectedBytes}`);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  console.log(` ok (${mb(buf.length)})`);
}

async function main() {
  if (!fs.existsSync(PKG)) {
    console.error('@mediapipe/tasks-vision is not installed. Run: npm install');
    process.exit(1);
  }

  console.log('MediaPipe bundle:');
  copy(path.join(PKG, 'vision_bundle.mjs'), path.join(VENDOR, 'tasks-vision.mjs'));

  console.log('wasm runtime:');
  for (const f of WASM_FILES) copy(path.join(PKG, 'wasm', f), path.join(WASM_OUT, f));

  console.log('landmark models:');
  for (const m of MODELS) await download(m.url, path.join(MODELS_OUT, m.name), m.bytes);

  const total = [
    path.join(VENDOR, 'tasks-vision.mjs'),
    ...WASM_FILES.map((f) => path.join(WASM_OUT, f)),
    ...MODELS.map((m) => path.join(MODELS_OUT, m.name)),
  ].reduce((a, p) => a + fs.statSync(p).size, 0);

  console.log(`\nvendored ${mb(total)} into web/vendor/. The page now needs no network.`);
}

main().catch((e) => {
  console.error('\nvendor failed:', e.message);
  process.exit(1);
});
