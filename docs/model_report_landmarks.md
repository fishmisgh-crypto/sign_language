# Model Report — landmark alphabet classifier

**Status: this is the shipping model.** Trained 2026-08-28. It replaces the image
EfficientNet, whose reported `val_accuracy: 1.0` was an artefact and must not be quoted.

---

## The number to use

| | |
|---|---|
| **Validation accuracy** | **93.2%** |
| Training accuracy | 99.0% |
| Classes | **28** — A–Z, `del`, `space` |
| Features | 63 (21 hand landmarks x 3), normalised per contract section 3 |
| Samples | 12308, extracted from 14,000 Kaggle images |
| Split | contiguous tail of each class held out |
| Model size | 234 KB (the image model was 17.4 MB) |

The train/validation gap is 5.8 points, which is healthy. The image model's gap was
zero, which is what a leaked split looks like.

## Read it with this caveat

93% is a real measurement of a **narrow** thing. Every frame in the Kaggle corpus is
the same signer, the same hand, the same room, the same lighting. A contiguous split
measures generalisation across **time**, not across **people**.

Real-world accuracy on a different person in a different room will be lower, and
nothing in this dataset can say how much. Quoting 93% as "the app is 93% accurate"
would repeat the original mistake in a quieter voice.

## Why landmarks, and what changed

| | image model (removed) | landmark model (shipping) |
|---|---|---|
| Input | `[1,224,224,3]` raw pixels | `[1,63]` hand geometry |
| Size | 17.4 MB | 234 KB |
| Classes | 29 (incl. `nothing`) | 28 |
| Reported accuracy | 1.0 — leaked random split | 0.932 — contiguous split |
| Invariant to | nothing | skin tone, lighting, background, sleeve, sensor |

Landmarks discard everything the pixel model was memorising and keep the part that
carries the meaning. This is the shape `web/` already used.

**`nothing` is gone**, and that is deliberate. A landmark model cannot represent it:
no hand means no landmarks. Measured, not assumed — extraction detects a hand in 0%
of the `nothing` images. "No hand in view" is a structural state, handled by the
absence of a detection.

## Per-class recall

Sorted worst first, because an average hides a class that is quietly useless.

| Class | Recall | |
|---|---|---|
| `N` | 0.441 | **weak** |
| `R` | 0.787 | **weak** |
| `M` | 0.797 | **weak** |
| `P` | 0.852 | ok |
| `I` | 0.915 | ok |
| `J` | 0.916 | ok |
| `D` | 0.917 | ok |
| `W` | 0.922 | ok |
| `Q` | 0.926 | ok |
| `O` | 0.929 | ok |
| `X` | 0.929 | ok |
| `V` | 0.935 | ok |
| `L` | 0.953 | strong |
| `space` | 0.955 | strong |
| `A` | 0.956 | strong |
| `S` | 0.958 | strong |
| `del` | 0.959 | strong |
| `Z` | 0.967 | strong |
| `E` | 0.967 | strong |
| `Y` | 0.970 | strong |
| `K` | 0.979 | strong |
| `G` | 0.980 | strong |
| `H` | 0.989 | strong |
| `U` | 0.989 | strong |
| `B` | 1.000 | strong |
| `C` | 1.000 | strong |
| `F` | 1.000 | strong |
| `T` | 1.000 | strong |

### The weak ones, and why

**N (0.44) and M (0.80)** are thumb-tucked fists. MediaPipe finds the hand less often
for them at all — detection ran at 10% for N and 30% for M during extraction, so they
are also the thinnest classes (295 and 321 samples against ~470 elsewhere). The
geometry that survives is nearly identical between them.

**R (0.79)** crosses two fingers, which the 21-point topology barely distinguishes
from U and V.

These three are listed in `AlphabetLabels.unreliable` so the UI can prefer a
correction affordance over a confident answer. A test asserts that list matches the
measured recall, so it cannot go stale after a retrain.

## Reproducing

```
python ml/alphabet_landmarks.py --per-class 500   # ~22 min, writes landmarks.npz
python ml/train_alphabet_landmarks.py --epochs 60 # trains, exports, installs
```

The trainer writes `app/assets/models/landmark_alphabet.tflite` and a
machine-checkable `landmark_contract.json`, which `test/landmark_contract_test.dart`
verifies on CI — including a sha256 of the model, so a silent swap fails a test
rather than a user.
