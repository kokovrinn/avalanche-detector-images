"""Project-wide constants and paths.

All paths can be overridden with environment variables so that training can
run in Colab, on a laptop or in CI without editing source code.
"""

from __future__ import annotations

import os
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]

# ---------------------------------------------------------------------------
# Dataset
# ---------------------------------------------------------------------------

DATASET_URL = (
    "https://researchdata.uibk.ac.at/records/h07f4-qzd17/files/"
    "uibk_avalanches.zip?download=1"
)
DATASET_MD5 = "a384d5d3b741cc8f05426bd0bd12488c"
DATASET_DOI = "10.48323/h07f4-qzd17"
DATASET_CITATION = (
    "University of Innsbruck, Lo.La Peak Solutions GmbH, Avalanche Warning "
    "Service Tyrol, Avalanche Warning Service Bavaria (2023). UIBK Avalanche "
    "Dataset (v0.0.1). https://doi.org/10.48323/h07f4-qzd17"
)

# Folder names inside the archive map to model output indices.
CLASS_SLUGS = ("none", "glide", "loose", "slab")
FOLDER_TO_INDEX = {slug: index for index, slug in enumerate(CLASS_SLUGS)}
CLASS_NAMES = (
    "No avalanche",
    "Glide avalanche",
    "Loose-snow avalanche",
    "Slab avalanche",
)
CLASS_DESCRIPTIONS = (
    "Mountain landscape without a visible avalanche.",
    "Snow layer sliding over the ground, often with a visible glide crack.",
    "Point-release avalanche that widens as it entrains cohesionless snow.",
    "Cohesive snow slab released along a well-defined fracture line.",
)
NUM_CLASSES = len(CLASS_NAMES)

# ---------------------------------------------------------------------------
# Model and preprocessing
# ---------------------------------------------------------------------------

IMG_SIZE = 256
IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)
DEFAULT_THRESHOLD = 0.5
SEED = 42

# ---------------------------------------------------------------------------
# Reproducible training defaults (mirror the original notebook)
# ---------------------------------------------------------------------------

MAX_TRAIN_PER_CLASS = 400
VAL_FRACTION = 0.15
BATCH_SIZE = 32
EPOCHS = 8
LR_BACKBONE = 1e-4
LR_HEAD = 1e-3
WEIGHT_DECAY = 1e-4
NUM_WORKERS = 2

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------

DATA_DIR = Path(os.environ.get("AVALANCHE_DATA_DIR", PROJECT_ROOT / "data"))
MODELS_DIR = Path(os.environ.get("AVALANCHE_MODEL_DIR", PROJECT_ROOT / "models"))
CHECKPOINTS_DIR = MODELS_DIR / "checkpoints"
WEB_MODELS_DIR = PROJECT_ROOT / "web" / "public" / "models"
DOCS_DIR = PROJECT_ROOT / "docs"
FIGURES_DIR = DOCS_DIR / "figures"

DATASET_ZIP = DATA_DIR / "uibk_avalanches.zip"
CHECKPOINT_PATH = CHECKPOINTS_DIR / "avalanche_resnet50.pt"
ONNX_FP32_PATH = MODELS_DIR / "avalanche_resnet50.onnx"
ONNX_INT8_PATH = MODELS_DIR / "avalanche_resnet50_int8.onnx"
WEB_ONNX_PATH = WEB_MODELS_DIR / "avalanche_resnet50_int8.onnx"
FC_WEIGHTS_PATH = WEB_MODELS_DIR / "fc_weights.json"
MODEL_CARD_PATH = WEB_MODELS_DIR / "model_card.json"

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff", ".webp"}

for directory in (DATA_DIR, MODELS_DIR, CHECKPOINTS_DIR, WEB_MODELS_DIR, FIGURES_DIR):
    directory.mkdir(parents=True, exist_ok=True)
