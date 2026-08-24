from __future__ import annotations

import os

ML_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(ML_DIR)

DATA_DIR = os.path.join(ML_DIR, "data")
LANDMARK_DIR = os.path.join(DATA_DIR, "train_landmark_files")
ARTIFACT_DIR = os.path.join(ML_DIR, "artifacts")

TRAIN_CSV = os.path.join(DATA_DIR, "train.csv")
SUBSET_CSV = os.path.join(DATA_DIR, "subset.csv")

X_TRAIN_NPY = os.path.join(ARTIFACT_DIR, "X_train.npy")
Y_TRAIN_NPY = os.path.join(ARTIFACT_DIR, "y_train.npy")
X_VAL_NPY = os.path.join(ARTIFACT_DIR, "X_val.npy")
Y_VAL_NPY = os.path.join(ARTIFACT_DIR, "y_val.npy")
DATASET_META_JSON = os.path.join(ARTIFACT_DIR, "dataset_meta.json")
KERAS_MODEL = os.path.join(ARTIFACT_DIR, "model.keras")
TRAIN_HISTORY_JSON = os.path.join(ARTIFACT_DIR, "train_history.json")

DOCS_DIR = os.path.join(PROJECT_ROOT, "docs")
MODEL_REPORT_MD = os.path.join(DOCS_DIR, "model_report.md")
GOLDEN_VECTOR_JSON = os.path.join(DOCS_DIR, "golden_vector.json")

APP_MODELS_DIR = os.path.join(PROJECT_ROOT, "app", "assets", "models")
LABELS_JSON = os.path.join(APP_MODELS_DIR, "labels.json")
LABELS_LOCK_JSON = os.path.join(APP_MODELS_DIR, "labels.lock.json")
TFLITE_MODEL = os.path.join(APP_MODELS_DIR, "model.tflite")

T = 32
F = 153
NUM_LANDMARKS = 21
NUM_COORDS = 3
HAND_FEATURES = NUM_LANDMARKS * NUM_COORDS
LEFT_HAND_OFFSET = 0
RIGHT_HAND_OFFSET = HAND_FEATURES
WRIST_INDEX = 0

POSE_LANDMARK_INDICES = (0, 11, 12, 13, 14, 15, 16, 23, 24)
POSE_LANDMARK_NAMES = (
    "nose", "left_shoulder", "right_shoulder", "left_elbow", "right_elbow",
    "left_wrist", "right_wrist", "left_hip", "right_hip",
)
NUM_POSE_LANDMARKS = len(POSE_LANDMARK_INDICES)
POSE_FEATURES = NUM_POSE_LANDMARKS * NUM_COORDS
POSE_OFFSET = 2 * HAND_FEATURES

POSE_LEFT_SHOULDER = POSE_LANDMARK_INDICES.index(11)
POSE_RIGHT_SHOULDER = POSE_LANDMARK_INDICES.index(12)

POSE_INDEX_TO_SLOT = {bp: slot for slot, bp in enumerate(POSE_LANDMARK_INDICES)}

TOTAL_LANDMARKS = 2 * NUM_LANDMARKS + NUM_POSE_LANDMARKS

assert HAND_FEATURES * 2 + POSE_FEATURES == F, \
    "feature layout is two 63-wide hand blocks plus one 27-wide pose block (contract 2)"
assert TOTAL_LANDMARKS * NUM_COORDS == F
assert len(POSE_LANDMARK_NAMES) == NUM_POSE_LANDMARKS
assert POSE_OFFSET == 126 and POSE_OFFSET + POSE_FEATURES == 153

SCALE_EPSILON = 1e-6

PAD_VALUE = 0.0

HANDEDNESS_LEFT = "left"
HANDEDNESS_RIGHT = "right"

DEFAULT_VOCABULARY = [
    "hello",
    "bye",
    "thankyou",
    "please",
    "yes",
    "no",
    "water",
    "food",
    "drink",
    "milk",
    "hungry",
    "thirsty",
    "potty",
    "snack",
    "sick",
    "hot",
    "happy",
    "sad",
    "mad",
    "sleepy",
    "sleep",
    "wait",
    "mom",
    "dad",
    "man",
    "girl",
    "boy",
    "person",
    "home",
    "store",
    "go",
    "finish",
    "open",
    "close",
    "look",
    "listen",
    "now",
    "later",
    "morning",
    "night",
]

VOCABULARY_FILE = os.path.join(DATA_DIR, "vocabulary.txt")

VOCABULARY_ENV_VAR = "ASL_VOCABULARY_FILE"

MAX_VOCABULARY = 250

def read_vocabulary_file(path: str) -> list:

    words = []
    with open(path, "r", encoding="utf-8") as fh:
        for line in fh:
            word = line.split("#", 1)[0].strip()
            if word:
                words.append(word)
    return words

def validate_vocabulary(words) -> list:

    words = [str(w) for w in words]
    if not words:
        raise ValueError("vocabulary is empty")
    seen = set()
    dupes = sorted({w for w in words if w in seen or seen.add(w)})
    if dupes:
        raise ValueError(
            "duplicate words in the vocabulary: %s. The output vector is positional, so a "
            "duplicate makes two indices mean the same word and neither trainable." % dupes
        )
    return words

def _load_vocabulary():
    env_path = os.environ.get(VOCABULARY_ENV_VAR)
    if env_path:
        return validate_vocabulary(read_vocabulary_file(env_path)), env_path
    if os.path.exists(VOCABULARY_FILE):
        return validate_vocabulary(read_vocabulary_file(VOCABULARY_FILE)), VOCABULARY_FILE
    return list(DEFAULT_VOCABULARY), "ml/config.py DEFAULT_VOCABULARY"

VOCABULARY, VOCABULARY_SOURCE = _load_vocabulary()
NUM_CLASSES = len(VOCABULARY)

def set_vocabulary(words, source: str = "runtime") -> list:

    global VOCABULARY, NUM_CLASSES, VOCABULARY_SOURCE
    VOCABULARY = validate_vocabulary(words)
    NUM_CLASSES = len(VOCABULARY)
    VOCABULARY_SOURCE = source
    return VOCABULARY

def write_vocabulary_file(words, path: str | None = None) -> str:

    path = path or VOCABULARY_FILE
    words = validate_vocabulary(words)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("# Model vocabulary. Order IS the model's output order -- see\n")
        fh.write("# docs/model_io_contract.md section 2. Do not re-sort after training.\n")
        for word in words:
            fh.write(word + "\n")
    return path

KAGGLE_COMPETITION = "asl-signs"

MAX_SAMPLES_PER_CLASS = 100

DOWNLOAD_BUDGET_GB = 20.0
DISK_RESERVE_GB = 5.0

MEAN_PARQUET_MB = 0.58

DOWNLOAD_RETRIES = 3

VAL_FRACTION = 0.20

SEED = 42

TARGET_VAL_ACCURACY = 0.85
MAX_ITERATIONS = 8

EPOCHS_PER_ITERATION = 60
BATCH_SIZE = 32
LEARNING_RATE = 1e-3
EARLY_STOPPING_PATIENCE = 10

USE_AUGMENTATION = True
AUG_ROTATION_RADIANS = 0.12
AUG_FRAME_DROPOUT_P = 0.08

KERAS_TFLITE_TOLERANCE = 1e-5
GOLDEN_VECTOR_TOLERANCE = 1e-4

CONFIDENCE_HIGH = 0.70
CONFIDENCE_LOW = 0.45
STABILITY_WINDOWS = 3

def ensure_dirs(*paths: str) -> None:

    for p in paths:
        os.makedirs(p, exist_ok=True)
