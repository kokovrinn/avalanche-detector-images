from pathlib import Path

import numpy as np
import pytest
from PIL import Image

from avalanche_detector.colormap import apply_colormap, overlay_heatmap, turbo_lut
from avalanche_detector.config import CHECKPOINT_PATH, CLASS_NAMES, ONNX_INT8_PATH
from avalanche_detector.inference import (
    cam_from_features,
    preprocess_batch,
    preprocess_image,
    softmax,
)


def test_softmax_is_a_distribution() -> None:
    probabilities = softmax(np.array([1.0, 2.0, 3.0, 4.0], dtype=np.float32))
    assert probabilities.shape == (4,)
    assert np.isclose(probabilities.sum(), 1.0)
    assert probabilities.argmax() == 3


def test_softmax_is_numerically_stable() -> None:
    probabilities = softmax(np.array([1000.0, 1001.0], dtype=np.float32))
    assert np.isfinite(probabilities).all()
    assert np.isclose(probabilities.sum(), 1.0)


def test_preprocess_image_shape_and_range() -> None:
    image = Image.new("RGB", (320, 180), color=(120, 30, 200))
    tensor = preprocess_image(image)
    assert tensor.shape == (1, 3, 256, 256)
    assert tensor.dtype == np.float32
    assert np.isfinite(tensor).all()


def test_preprocess_batch_shape() -> None:
    images = np.zeros((3, 256, 256, 3), dtype=np.uint8)
    batch = preprocess_batch(images)
    assert batch.shape == (3, 3, 256, 256)


def test_cam_from_features_highlights_the_weighted_channel() -> None:
    features = np.zeros((1, 4, 2, 2), dtype=np.float32)
    features[0, 0, 1, 1] = 1.0
    weights = np.zeros((4, 4), dtype=np.float32)
    weights[0, 0] = 1.0
    cam = cam_from_features(features, weights, class_index=0, size=8)
    assert cam.shape == (8, 8)
    assert cam.min() >= 0.0
    assert cam.max() <= 1.0
    assert cam[7, 7] == pytest.approx(1.0, abs=1e-5)


def test_colormap_and_overlay() -> None:
    lut = turbo_lut()
    assert lut.shape == (256, 3)
    heatmap = np.linspace(0, 1, 16 * 16, dtype=np.float32).reshape(16, 16)
    colors = apply_colormap(heatmap)
    assert colors.shape == (16, 16, 3)
    image = np.full((16, 16, 3), 128, dtype=np.uint8)
    overlay = overlay_heatmap(image, heatmap)
    assert overlay.shape == image.shape
    assert overlay.dtype == np.uint8


def test_model_metadata_contract() -> None:
    assert len(CLASS_NAMES) == 4
    assert CLASS_NAMES[0] == "No avalanche"


@pytest.mark.integration
def test_checkpoint_loads() -> None:
    if not Path(CHECKPOINT_PATH).exists():
        pytest.skip("Training checkpoint is not versioned")
    from avalanche_detector.model import load_checkpoint

    model, metadata = load_checkpoint(CHECKPOINT_PATH, device="cpu")
    assert metadata["img_size"] == 256
    assert next(model.parameters()).shape[0] > 0


@pytest.mark.integration
def test_onnx_artifact_runs() -> None:
    if not Path(ONNX_INT8_PATH).exists():
        pytest.skip("ONNX artifact is not present")
    import onnxruntime as ort

    session = ort.InferenceSession(str(ONNX_INT8_PATH), providers=["CPUExecutionProvider"])
    batch = np.zeros((1, 3, 256, 256), dtype=np.float32)
    logits, features = session.run(["logits", "features"], {"input": batch})
    assert logits.shape == (1, 4)
    assert features.shape[1] == 2048
    probabilities = softmax(logits[0])
    assert np.isclose(probabilities.sum(), 1.0)
