"""Small, dependency-free colormap used for heatmap overlays."""

from __future__ import annotations

import numpy as np

# A compact approximation of Google's Turbo colormap. Values are 0-255.
_TURBO_STOPS: tuple[tuple[float, tuple[int, int, int]], ...] = (
    (0.00, (48, 18, 59)),
    (0.15, (50, 85, 180)),
    (0.30, (33, 145, 220)),
    (0.45, (34, 197, 160)),
    (0.60, (140, 220, 70)),
    (0.75, (245, 220, 50)),
    (0.88, (245, 130, 30)),
    (1.00, (180, 25, 20)),
)


def turbo_lut(size: int = 256) -> np.ndarray:
    """Return a ``(size, 3)`` uint8 lookup table."""
    positions = np.array([stop[0] for stop in _TURBO_STOPS])
    colors = np.array([stop[1] for stop in _TURBO_STOPS], dtype=np.float32)
    x = np.linspace(0.0, 1.0, size)
    lut = np.stack(
        [np.interp(x, positions, colors[:, channel]) for channel in range(3)],
        axis=1,
    )
    return np.clip(lut, 0, 255).astype(np.uint8)


def apply_colormap(values: np.ndarray) -> np.ndarray:
    """Map values in ``[0, 1]`` to RGB uint8 using the Turbo LUT."""
    values = np.clip(values, 0.0, 1.0)
    indices = (values * 255).astype(np.uint8)
    return turbo_lut()[indices]


def overlay_heatmap(
    image_rgb: np.ndarray,
    heatmap: np.ndarray,
    alpha: float = 0.45,
) -> np.ndarray:
    """Blend an RGB image with a normalized heatmap."""
    if image_rgb.dtype != np.uint8:
        image_rgb = np.clip(image_rgb, 0, 255).astype(np.uint8)
    color = apply_colormap(heatmap)
    blended = image_rgb.astype(np.float32) * (1 - alpha) + color.astype(np.float32) * alpha
    return np.clip(blended, 0, 255).astype(np.uint8)
