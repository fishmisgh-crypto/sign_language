# ML PRD — ASL Isolated-Word Recognition

**Status:** Checkpoint 0 — pending approval
**Owner:** Sub-Agent 1 (ML Data & Training)
**Binding input:** `docs/model_io_contract.md`

---

## 1. Objective

Train an on-device model that classifies a ~2-second hand-landmark sequence into one of N
locked English words, and export it as a `.tflite` file small and fast enough to run per-frame
on a mid-range Android phone.

**Non-goal:** continuous sentence-level translation, fingerspelling, or grammar. This is
*isolated word* recognition. Saying otherwise would oversell what the architecture can do.

---

## 2. Success criteria

| Metric | Target | How measured |
|---|---|---|
| Validation accuracy | **>= 85%** | Participant-disjoint validation split |
| Training iterations | **<= 8** | Stop at whichever comes first, per brief |
| Model size | < 5 MB | `.tflite` on disk |
| Inference latency | < 50 ms/window | Measured on target device, Checkpoint 4 |

**Stop condition (hard, from the brief):** halt at 85% validation accuracy or 8 training
iterations, whichever is reached first. Report the actual number reached — do not keep
tuning past the gate hoping for a better figure.

### On the 85% target
This is achievable for a small, well-separated vocabulary but is **not guaranteed**. The
honest risks are stated up front:
- Reduced sample count (targeted subset, not the full dataset) means less data per class.
- Hands-only features (per contract §1) discard body-location cues.
- Participant-disjoint validation is a genuinely harder test than random split — it measures
  generalization to a *new signer*, which is what the app actually needs.
A random split would report a flatteringly higher number. We use the harder split and report
the real one.

---

## 3. Dataset

**Source:** Kaggle `asl-signs` — the Google / PopSign Isolated Sign Language Recognition
competition dataset. Derived from PopSign, a game for families of deaf children, so the
vocabulary is everyday and caregiver-oriented.

**Why this one:** it ships **pre-extracted MediaPipe landmarks** as parquet. No video decoding.
On a CPU-only machine with an Intel Iris Xe and 7.7 GB RAM, running MediaPipe across thousands
of video clips would consume the entire session before training began. This dataset removes
that step entirely.

**Structure:**
```
train.csv                                    path, participant_id, sequence_id, sign
train_landmark_files/<participant_id>/<sequence_id>.parquet
    columns: frame, row_id, type, landmark_index, x, y, z
    type in {face, left_hand, pose, right_hand}   543 landmarks/frame
```

### Selective download — the storage strategy
The full dataset is ~55 GB; the machine has 38 GB free. But it is stored as thousands of small
per-sequence parquet files, so we do not need the whole thing:

1. Download `train.csv` alone (small).
2. Filter to the locked vocabulary and cap samples per class.
3. Download **only those sequences'** parquet files, individually.

At ~50-200 KB per file, 12 words x ~250 samples is roughly **300-600 MB**. This is the single
decision that makes the project fit on this machine.

**Blocked on:** Kaggle API credentials **and** acceptance of the `asl-signs` competition rules
on the Kaggle website. The API returns 403 without the second step even when credentials are valid.

---

## 4. Pipeline

| Stage | Script | Output |
|---|---|---|
| 1 | `fetch_subset.py` | `ml/data/train.csv`, selected `.parquet` files |
| 2 | `lock_vocabulary.py` | `labels.json` (frozen order), `docs/vocabulary.md` |
| 3 | `features.py` | normalization — single source of truth, contract §3 |
| 4 | `build_dataset.py` | `X.npy [S,32,126]`, `y.npy [S]`, participant-disjoint split |
| 5 | `model.py` | architecture |
| 6 | `train.py` | `model.keras`, `docs/model_report.md`, confusion matrix |
| 7 | `export_tflite.py` | `app/assets/models/model.tflite` |
| 8 | `golden_vector.py` | `docs/golden_vector.json` — parity fixture |

### Split policy
**Participant-disjoint.** No signer appears in both train and validation. A random split leaks
signer identity and inflates the reported number — the model learns *that person's* hands
rather than the sign. Target ~80/20 by participant, sizes reported honestly since participants
contribute unequal counts.

### Class balance
Cap samples per class to the minimum across the locked vocabulary, so no class dominates.
Report the resulting per-class counts.

---

## 5. Architecture

```
Input      [32, 126]
Masking    mask_value=0.0          # all-zero frames = padding, contract §3.1/§4
BiGRU      128, return_sequences   # bidirectional: sign meaning depends on full trajectory
Dropout    0.3
GRU        64
Dropout    0.3
Dense      64, ReLU
Dense      N,  softmax
```

### DEVIATION (Checkpoint 1, verified): `unroll=True` on both GRU layers

Sub-Agent 1 hit this during export and it is worth recording, because it is a silent-failure
class of bug. A **rolled** GRU converts to a TFLite `while` loop that requires
`SELECT_TF_OPS` (the TensorFlow Flex delegate). `tflite_flutter` does **not** bundle the Flex
delegate on Android. So the rolled model converts cleanly, passes every Python-side test —
the Python interpreter *does* support Flex — and then fails to load on the phone.

Measured, not assumed. Conversion probe against builtins-only:

| Variant | Converts without Flex |
|---|---|
| BiGRU + Masking (original spec) | **no** |
| BiGRU, no Masking | no |
| **BiGRU `unroll=True` + Masking** | **yes** |
| Conv1D temporal CNN (alternative) | yes |

`unroll=True` keeps the specified architecture *and* the masking layer, so no redesign was
needed. Unrolling is cheap here because `T=32` is fixed and small.

`export_tflite.py` now permits **builtins only** — `SELECT_TF_OPS` is deliberately absent, so
a future change that reintroduces Flex fails loudly at export instead of on a user's phone.

Verified end-to-end on the real `model.py`:

```
params            263,372
tflite size       1410 KB        (target < 5 MB)
flex ops          NONE
input / output    [1,32,126] float32 -> [1,12] float32   (contract §2)
keras vs tflite   max abs diff 1.49e-08                   (target < 1e-5)
```

Deliberately small — this must run per-window on a phone, and the input is already a compact
normalized representation rather than raw pixels. Optimizer Adam, loss categorical
crossentropy, early stopping on validation accuracy.

**Augmentation** (train split only, and only transforms that survive contract §3 normalization):
- small rotation / scale jitter on landmark coordinates
- temporal jitter in resampling offsets
- random frame dropout, simulating missed detections on-device

Mirroring as augmentation is **excluded**: it swaps handedness, and per contract §3.5
handedness is semantically meaningful. Mirroring would teach the model that left- and
right-handed variants are the same sign, which is the exact confusion the contract works to prevent.

---

## 6. Export & verification

Export float32 TFLite (no quantization initially — quantization is an optimization to attempt
only if latency misses target, since it can move outputs enough to break the 1e-4 parity check).

Verification before handoff to Sub-Agent 2:
1. Python TFLite interpreter reproduces Keras output within 1e-5
2. `golden_vector.json` emitted
3. `docs/model_report.md` written: per-class precision/recall, confusion matrix, actual val
   accuracy, actual iteration count, per-class sample counts

The confusion matrix directly retunes the confidence thresholds in contract §6 — provisional
values there are replaced with measured ones.

---

## 7. Checkpoint reporting

Every checkpoint, Sub-Agent 1 reports: **current iteration, validation accuracy, blockers.**
Measured numbers only. If the 85% gate is not met by iteration 8, that is reported as the
result — not worked around, and not described as success.
