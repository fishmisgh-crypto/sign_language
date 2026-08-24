# Sign Language — browser recognizer

Recognizes isolated ASL words from the webcam, entirely in the browser, and shows each as
English + Amharic text with speech output.

The vocabulary is whatever the loaded model was trained on. Right now that is **six words**:
`boy, bye, close, dad, drink, finish`.

## Running it

The page is static. Any static server works; it must be `localhost` or HTTPS, because
`getUserMedia` requires a secure context.

```
npm run serve          # http://localhost:8137
```

`node_modules/` is build-time only. Serving `web/` alone is enough.

## Rebuilding the artifacts

Only needed after changing the model or the Python feature code.

```
npm install && npm run vendor    # MediaPipe wasm + .task files -> web/vendor/  (needs network)
npm run export                   # model weights + parity fixtures -> web/model/
npm run check                    # every verification below
```

`npm run export` swaps in a different model:

```
python tools/export_model.py --model ../ml/artifacts/model.keras --labels ../ml/artifacts/labels.json
```

Class count, labels, timesteps and feature width all come from `model/manifest.json` at
load time. Nothing in `src/` hard-codes six classes, so a larger model is a data change.
Amharic for all 40 curated words is already in `src/vocab.js`.

## What is verified, and how

`npm run check` runs all of these. Each one exists because the failure it catches would
otherwise be silent.

| Check | What it proves | Result |
|---|---|---|
| `verify_features.mjs` | `src/features.js` reproduces `ml/features.py` on 14 cases, including missing hand, degenerate hand, NaN coordinates, missing pose, coincident shoulders | exact, 0.00e+0 |
| `verify_infer.mjs` | `src/infer.js` reproduces the trained Keras model | max abs err 1.8e-7 |
| `verify_gate.mjs` | Contract §6 thresholds, 3-window stability, and announce-once | 14 behavioural assertions |
| `contrast.mjs` | Every colour pair meets WCAG AA, computed from sRGB relative luminance | all pass |
| `glyphcheck.mjs` | Every character on the page exists in the bundled font | no tofu |

`tools/export_model.py` additionally refuses to write anything unless its own numpy
forward pass matches Keras, so a bad export cannot reach the browser.

## How it works

```
camera frame
  -> HandLandmarker + PoseLandmarker      MediaPipe, vendored in web/vendor/
  -> features.js                          contract §3: hands wrist-origin then max-norm;
                                          pose mid-shoulder origin then shoulder-width scale
  -> rolling 32-frame window               contract §4
  -> infer.js                             BiGRU(128) -> GRU(64) -> Dense -> softmax
  -> gate.js                              contract §6 + stability
  -> English + Amharic + speech
```

Handedness comes from MediaPipe's own classification, never from screen position — the
preview is mirrored in Self View, and inferring handedness from x would put every sign in
the wrong half of the feature vector (contract §3.5).

### Inference without a tensor library

`tools/export_model.py` writes the weights as a flat float32 blob and `src/infer.js` runs
the forward pass directly. That avoids shipping TF.js and avoids the tensorflowjs
converter's version pinning. The whole model is 1.13 MB.

**One documented gap.** Keras's `Bidirectional` with `unroll=True` and `go_backwards=True`
over a *masked* sequence produces backward outputs this port does not reproduce exactly.
With no masked timestep the two agree to ~5e-7. The capture buffer never admits an
all-zero frame, so a window is always 32 real observations and that branch is never
entered. Both files say so at the point where it matters.

## Privacy

After load there are no network requests. The landmark detectors, model weights, and font
are all served from this origin — verified by reading the network log, every entry is
same-origin. No frame, landmark, or prediction is uploaded, and there is no analytics.

## Honest status

- **68.9%, plus or minus 4.1 points**, by 3-fold leave-participants-out cross-validation
  on the six words. No signer appears in both halves, so it reflects an unseen person.
  Roughly one in three attempts is wrong.
- The 40-word model does not exist yet.
- The Amharic strings are drafted by a non-native speaker and are awaiting review.
- This is not a translator: no sentences, no grammar, no fingerspelling.

## Layout

```
index.html          the page
styles.css          design tokens + layout
app.js              UI controller: camera, DOM, overlay
src/features.js     port of ml/features.py
src/infer.js        forward pass
src/gate.js         confidence gate (contract §6)
src/recognizer.js   the pipeline
src/speech.js       speechSynthesis, honest degradation
src/vocab.js        English -> Amharic, keyed by label string
model/              weights.bin, manifest.json, parity fixtures
vendor/             MediaPipe wasm + .task models  (generated)
tools/              exporters and verifiers
```
