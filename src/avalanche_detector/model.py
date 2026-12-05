"""ResNet-50 definition and checkpoint loading."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import torch
from torch import nn
from torchvision import models

from .config import CLASS_NAMES, NUM_CLASSES


class ResNet50WithFeatures(nn.Module):
    """ResNet-50 that returns both logits and the layer4 feature map.

    The feature map is needed to build class activation maps (CAM) without
    gradients, both in Python and in the browser.
    """

    def __init__(self, backbone: nn.Module) -> None:
        super().__init__()
        self.backbone = backbone

    def forward(self, x: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        b = self.backbone
        x = b.conv1(x)
        x = b.bn1(x)
        x = b.relu(x)
        x = b.maxpool(x)
        x = b.layer1(x)
        x = b.layer2(x)
        x = b.layer3(x)
        features = b.layer4(x)
        pooled = b.avgpool(features)
        logits = b.fc(torch.flatten(pooled, 1))
        return logits, features


def build_resnet50(pretrained: bool = False) -> ResNet50WithFeatures:
    """Create a ResNet-50 with a fresh 4-way classification head."""
    weights = models.ResNet50_Weights.DEFAULT if pretrained else None
    backbone = models.resnet50(weights=weights)
    backbone.fc = nn.Linear(backbone.fc.in_features, NUM_CLASSES)
    return ResNet50WithFeatures(backbone)


def get_device(preference: str | None = None) -> torch.device:
    """Pick the best available device, with an optional explicit override."""
    if preference:
        return torch.device(preference)
    if torch.cuda.is_available():
        return torch.device("cuda")
    if torch.backends.mps.is_available():
        return torch.device("mps")
    return torch.device("cpu")


def load_checkpoint(
    path: str | Path,
    device: str | torch.device = "cpu",
) -> tuple[ResNet50WithFeatures, dict[str, Any]]:
    """Load a state dict saved by the training notebook or this package.

    The original notebook stores ``{"state_dict": ..., "clases": ...}``.
    A plain state dict is also accepted.
    """
    path = Path(path)
    if not path.exists():
        raise FileNotFoundError(f"Checkpoint not found: {path}")

    try:
        payload = torch.load(path, map_location="cpu", weights_only=True)
    except Exception:
        # Older checkpoints may contain metadata types that weights_only=True
        # does not allow. They are local, trusted training artifacts.
        payload = torch.load(path, map_location="cpu", weights_only=False)

    metadata: dict[str, Any] = {}
    if isinstance(payload, dict) and "state_dict" in payload:
        metadata = {k: v for k, v in payload.items() if k != "state_dict"}
        state_dict = payload["state_dict"]
    else:
        state_dict = payload

    if not isinstance(state_dict, dict):
        raise TypeError(f"Unsupported checkpoint format: {type(state_dict)}")

    # DataParallel checkpoints use a "module." prefix.
    state_dict = {k.removeprefix("module."): v for k, v in state_dict.items()}
    # The original notebook saved the bare torchvision ResNet state dict.
    if state_dict and not any(key.startswith("backbone.") for key in state_dict):
        state_dict = {f"backbone.{key}": value for key, value in state_dict.items()}

    model = build_resnet50(pretrained=False)
    model.load_state_dict(state_dict)
    model.to(device)
    model.eval()

    metadata.setdefault("classes", list(CLASS_NAMES))
    return model, metadata
