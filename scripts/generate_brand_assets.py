"""Generate the favicon, app icons and manifest assets.

The mark is a rounded alpine tile with a snow-capped ridge and a cyan
avalanche flow. Run ``python scripts/generate_brand_assets.py`` after changing
the palette or the mark.
"""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageDraw

SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Avalanche Detector">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#12233d"/>
      <stop offset="1" stop-color="#060c17"/>
    </linearGradient>
    <linearGradient id="snow" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f8fbff"/>
      <stop offset="1" stop-color="#93c5fd"/>
    </linearGradient>
    <linearGradient id="flow" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#67e8f9"/>
      <stop offset="1" stop-color="#0891b2"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#bg)" stroke="#1e3a5f" stroke-width="1.5"/>
  <path d="M8 50 24 21l7 12 4.5-7L52 50H8Z" fill="url(#snow)"/>
  <path d="M31 33 35.5 26 52 50H31Z" fill="#b6c9e6"/>
  <path d="m24 21 4.2 7.2L24 26.8l-3.6 1.7L24 21Z" fill="#67e8f9"/>
  <path d="M31 50c5-3 8-8 9.5-14 2.5 4 3 8.7 1.2 14" fill="url(#flow)" opacity=".95"/>
  <path d="M38 50c2.8-2.4 4.4-5.8 5.2-9.5" stroke="#e8effa" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>
  <circle cx="47" cy="16" r="2.4" fill="#67e8f9"/>
  <circle cx="52" cy="21" r="1.1" fill="#e8effa" opacity=".7"/>
</svg>
"""

SCALE = 16
SIZE = 64 * SCALE


def point(x: float, y: float) -> tuple[int, int]:
    return (round(x * SCALE), round(y * SCALE))


def polygon(points: list[tuple[float, float]]) -> list[tuple[int, int]]:
    return [point(x, y) for x, y in points]


def interpolate(start: tuple[int, int, int], end: tuple[int, int, int], t: float):
    return tuple(round(a + (b - a) * t) for a, b in zip(start, end, strict=True))


def render() -> Image.Image:
    image = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    gradient = Image.new("RGBA", (SIZE, SIZE))
    draw = ImageDraw.Draw(gradient)
    for y in range(SIZE):
        draw.line(
            [(0, y), (SIZE, y)],
            fill=interpolate((18, 35, 61), (6, 12, 23), y / SIZE),
        )
    mask = Image.new("L", (SIZE, SIZE), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (32, 32, SIZE - 32, SIZE - 32), radius=240, fill=255
    )
    image.alpha_composite(Image.composite(gradient, Image.new("RGBA", image.size), mask))
    draw = ImageDraw.Draw(image)

    draw.rounded_rectangle(
        (32, 32, SIZE - 32, SIZE - 32),
        radius=240,
        outline=(30, 58, 95, 255),
        width=12,
    )

    ridge = polygon([(8, 50), (24, 21), (31, 33), (35.5, 26), (52, 50)])
    draw.polygon(ridge, fill=(232, 239, 250, 255))
    draw.polygon(polygon([(31, 33), (35.5, 26), (52, 50), (31, 50)]), fill=(182, 201, 230, 255))
    draw.polygon(
        polygon([(24, 21), (28.2, 28.2), (24, 26.8), (20.4, 28.5)]),
        fill=(103, 232, 249, 255),
    )

    flow = polygon(
        [
            (31, 50),
            (34.6, 45.8),
            (33.2, 42.2),
            (37.2, 38.8),
            (36.4, 35.6),
            (40.5, 36.0),
            (42.6, 40.0),
            (40.6, 44.5),
            (42.8, 50),
        ]
    )
    draw.polygon(flow, fill=(34, 211, 238, 242))
    draw.line(
        [point(38, 50), point(40.3, 45.5), point(43.2, 40.5)],
        fill=(232, 239, 250, 210),
        width=20,
        joint="curve",
    )
    draw.ellipse(
        (point(44.6, 13.6)[0], point(44.6, 13.6)[1], point(49.4, 18.4)[0], point(49.4, 18.4)[1]),
        fill=(103, 232, 249, 255),
    )
    draw.ellipse(
        (point(50.9, 19.9)[0], point(50.9, 19.9)[1], point(53.1, 22.1)[0], point(53.1, 22.1)[1]),
        fill=(232, 239, 250, 180),
    )
    return image


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path("web/public"))
    args = parser.parse_args()
    output = args.output
    output.mkdir(parents=True, exist_ok=True)

    (output / "favicon.svg").write_text(SVG, encoding="utf-8")
    image = render()
    image.resize((512, 512), Image.Resampling.LANCZOS).save(
        output / "icon-512.png", optimize=True
    )
    image.resize((192, 192), Image.Resampling.LANCZOS).save(output / "icon-192.png", optimize=True)
    image.resize((180, 180), Image.Resampling.LANCZOS).save(
        output / "apple-touch-icon.png", optimize=True
    )
    image.resize((32, 32), Image.Resampling.LANCZOS).save(
        output / "favicon-32x32.png", optimize=True
    )
    image.resize((512, 512), Image.Resampling.LANCZOS).save(
        output / "favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)]
    )
    print(f"Brand assets written to {output}")


if __name__ == "__main__":
    main()
