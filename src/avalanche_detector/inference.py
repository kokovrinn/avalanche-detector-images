"""Inference, Grad-CAM and gradient-free CAM utilities."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image, ImageFile

from .colormap import overlay_heatmap
from .config import (
    CLASS_NAMES,
    DEFAULT_THRESHOLD,
    IMAGENET_MEAN,
    IMAGENET_STD,
    IMG_SIZE,
    NUM_CLASSES,
)
from .model import ResNet50WithFeatures

ImageFile.LOAD_TRUNCATED_IMAGES = True


@dataclass(frozen=True)
class Prediction:
    """Human-readable result of a single-image prediction."""

    probabilities: tuple[float, ...]
    class_index: int
    class_name: str
    avalanche_probability: float
    is_avalanche: bool
    threshold: float

    def as_dict(self) -> dict:
        return {
            "probabilities": {
                name: round(probability, 6)
                for name, probability in zip(CLASS_NAMES, self.probabilities, strict=True)
            },
            "class_index": self.class_index,
            "class_name": self.class_name,
            "avalanche_probability": round(self.avalanche_probability, 6),
            "is_avalanche": self.is_avalanche,
            "threshold": self.threshold,
        }


def softmax(logits: np.ndarray) -> np.ndarray:
    shifted = logits - logits.max(axis=-1, keepdims=True)
    exp = np.exp(shifted)
    return exp / exp.sum(axis=-1, keepdims=True)


def preprocess_image(image: Image.Image, size: int = IMG_SIZE) -> np.ndarray:
    """Convert a PIL image to a normalized ``(1, 3, size, size)`` float32 array."""
    image = image.convert("RGB")
    # ``draft`` speeds up JPEG decoding without changing the final resize.
    if hasattr(image, "draft"):
        image.draft("RGB", (size * 2, size * 2))
    image = image.resize((size, size), Image.Resampling.LANCZOS)
    array = np.asarray(image, dtype=np.float32) / 255.0
    array = (array - np.asarray(IMAGENET_MEAN, dtype=np.float32)) / np.asarray(
        IMAGENET_STD, dtype=np.float32
    )
    return np.transpose(array, (2, 0, 1))[None, ...].astype(np.float32)


def load_image(path: str | bytes) -> Image.Image:
    with Image.open(path) as image:
        return image.convert("RGB")


def preprocess_array(image: np.ndarray, size: int = IMG_SIZE) -> np.ndarray:
    """Preprocess an RGB uint8 array into a ``(3, size, size)`` float32 tensor."""
    pil = Image.fromarray(np.asarray(image, dtype=np.uint8), mode="RGB")
    array = pil.resize((size, size), Image.Resampling.LANCZOS)
    values = np.asarray(array, dtype=np.float32) / 255.0
    values = (values - np.asarray(IMAGENET_MEAN, dtype=np.float32)) / np.asarray(
        IMAGENET_STD, dtype=np.float32
    )
    return np.transpose(values, (2, 0, 1)).astype(np.float32)


def preprocess_batch(images: np.ndarray, size: int = IMG_SIZE) -> np.ndarray:
    """Preprocess a ``(N, H, W, 3)`` uint8 batch into ``(N, 3, size, size)``."""
    return np.stack([preprocess_array(image, size=size) for image in images])


def _logits_from_model(
    model: torch.nn.Module,
    tensor: torch.Tensor,
) -> torch.Tensor:
    output = model(tensor)
    return output[0] if isinstance(output, tuple) else output


@torch.no_grad()
def predict_tensor(
    model: ResNet50WithFeatures,
    tensor: np.ndarray | torch.Tensor,
    device: str | torch.device = "cpu",
    threshold: float = DEFAULT_THRESHOLD,
) -> tuple[Prediction, np.ndarray]:
    """Run the classifier and return the prediction plus raw logits."""
    if isinstance(tensor, np.ndarray):
        tensor = torch.from_numpy(tensor)
    tensor = tensor.to(device).float()
    model.eval()
    logits = _logits_from_model(model, tensor).detach().cpu().numpy()[0]
    probabilities = softmax(logits)

    p_avalanche = float(1.0 - probabilities[0])
    is_avalanche = p_avalanche >= threshold
    # When the binary score says "avalanche", pick the most likely avalanche
    # type even if the "none" class still has a plurality of the mass.
    class_index = int(np.argmax(probabilities[1:]) + 1) if is_avalanche else 0

    prediction = Prediction(
        probabilities=tuple(float(p) for p in probabilities),
        class_index=class_index,
        class_name=CLASS_NAMES[class_index],
        avalanche_probability=p_avalanche,
        is_avalanche=is_avalanche,
        threshold=threshold,
    )
    return prediction, logits


def predict_image(
    model: ResNet50WithFeatures,
    image: Image.Image | str,
    device: str | torch.device = "cpu",
    threshold: float = DEFAULT_THRESHOLD,
) -> Prediction:
    if isinstance(image, str):
        image = load_image(image)
    tensor = preprocess_image(image)
    prediction, _ = predict_tensor(model, tensor, device=device, threshold=threshold)
    return prediction


def gradcam(
    model: ResNet50WithFeatures,
    tensor: np.ndarray | torch.Tensor,
    device: str | torch.device = "cpu",
    class_index: int | None = None,
) -> tuple[np.ndarray, int, np.ndarray]:
    """Grad-CAM on the layer4 output, matching the original notebook."""
    if isinstance(tensor, np.ndarray):
        tensor = torch.from_numpy(tensor)
    tensor = tensor.to(device).float()
    model.eval()
    model.zero_grad(set_to_none=True)

    activations: dict[str, torch.Tensor] = {}

    def forward_hook(_module, _inputs, output):
        activations["value"] = output
        output.register_hook(lambda grad: activations.__setitem__("grad", grad.detach()))

    handle = model.backbone.layer4.register_forward_hook(forward_hook)
    try:
        with torch.enable_grad():
            logits = _logits_from_model(model, tensor)
            probabilities = torch.softmax(logits.detach(), dim=1)[0].cpu().numpy()
            index = int(logits.argmax(dim=1)) if class_index is None else int(class_index)
            logits[0, index].backward()
    finally:
        handle.remove()

    weights = activations["grad"].mean(dim=(2, 3), keepdim=True)
    cam = torch.relu((weights * activations["value"].detach()).sum(dim=1, keepdim=True))
    cam = F.interpolate(
        cam, size=(IMG_SIZE, IMG_SIZE), mode="bilinear", align_corners=False
    )[0, 0].cpu().numpy()
    cam = cam - cam.min()
    cam = cam / (cam.max() + 1e-8)
    return cam.astype(np.float32), index, probabilities


def cam_from_features(
    features: np.ndarray,
    fc_weights: np.ndarray,
    class_index: int,
    size: int = IMG_SIZE,
) -> np.ndarray:
    """Gradient-free CAM from layer4 features and the FC weights.

    For a ResNet with global average pooling, the class logit is a linear
    combination of the spatial feature map, so this is a faithful spatial
    decomposition of the model score.
    """
    features = np.asarray(features, dtype=np.float32)
    if features.ndim == 4:
        features = features[0]
    weights = np.asarray(fc_weights, dtype=np.float32)
    if weights.ndim != 2 or weights.shape[1] != features.shape[0]:
        raise ValueError(
            f"Expected FC weights of shape (classes, {features.shape[0]}), "
            f"got {weights.shape}"
        )
    cam = np.einsum("k,kij->ij", weights[class_index], features)
    cam = np.maximum(cam, 0.0)
    cam = cam - cam.min()
    cam = cam / (cam.max() + 1e-8)

    cam_tensor = torch.from_numpy(cam)[None, None]
    resized = F.interpolate(
        cam_tensor, size=(size, size), mode="bilinear", align_corners=False
    )[0, 0].numpy()
    return resized.astype(np.float32)


def render_overlay(image: Image.Image, cam: np.ndarray, alpha: float = 0.45) -> np.ndarray:
    """Return an RGB uint8 overlay of the image and its heatmap."""
    resized = image.convert("RGB").resize((IMG_SIZE, IMG_SIZE), Image.Resampling.LANCZOS)
    return overlay_heatmap(np.asarray(resized), cam, alpha=alpha)


def class_probabilities(prediction: Prediction) -> list[dict[str, float | str]]:
    """Convenience shape for APIs and JSON artifacts."""
    return [
        {"class_name": name, "probability": probability}
        for name, probability in zip(CLASS_NAMES, prediction.probabilities, strict=True)
    ]


__all__ = [
    "Prediction",
    "cam_from_features",
    "class_probabilities",
    "gradcam",
    "load_image",
    "predict_image",
    "predict_tensor",
    "preprocess_array",
    "preprocess_batch",
    "preprocess_image",
    "render_overlay",
    "softmax",
    "NUM_CLASSES",
]
