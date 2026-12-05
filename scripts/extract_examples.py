"""Copy a few labelled test images to the web app as examples."""

from __future__ import annotations

import argparse
import json
import sys
import zipfile
from pathlib import Path

import pandas as pd
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from avalanche_detector.config import (  # noqa: E402
    CLASS_NAMES,
    DATASET_ZIP,
    PROJECT_ROOT,
)
from avalanche_detector.data import (  # noqa: E402
    index_archive,
    load_manifest,
    records_for_manifest,
)

EXAMPLE_DIR = PROJECT_ROOT / "web" / "public" / "examples"
SLUGS = ("none", "glide", "loose", "slab")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=DATASET_ZIP)
    parser.add_argument(
        "--manifest",
        type=Path,
        default=PROJECT_ROOT / "docs" / "evidence" / "test_manifest.csv",
    )
    parser.add_argument("--size", type=int, default=640)
    parser.add_argument(
        "--predictions",
        type=Path,
        default=PROJECT_ROOT / "docs" / "evidence" / "predictions_test.csv",
    )
    args = parser.parse_args()

    records = index_archive(args.data)
    manifest = load_manifest(args.manifest)
    test_records = records_for_manifest(records, manifest)

    # Prefer examples that the exported model classifies correctly. This keeps
    # the public demo representative without hiding the measured error rates.
    preferred: dict[int, str] = {}
    if args.predictions.exists():
        frame = pd.read_csv(args.predictions)
        correct = frame[frame["correct"] == True]  # noqa: E712
        for label, class_name in enumerate(CLASS_NAMES):
            candidates = correct[correct["true_class"] == class_name].copy()
            if candidates.empty:
                continue
            if label == 0:
                candidates["confidence"] = 1.0 - candidates["p_avalanche"]
            else:
                candidates["confidence"] = candidates["p_avalanche"]
            candidates = candidates.sort_values("confidence", ascending=False)
            preferred[label] = Path(str(candidates.iloc[0]["image"])).stem.lower()

    chosen: dict[int, object] = {}
    for record in test_records:
        if record.label in chosen:
            continue
        wanted = preferred.get(record.label)
        if wanted is None or record.stem == wanted:
            chosen[record.label] = record
    for record in test_records:
        chosen.setdefault(record.label, record)
    chosen = {label: chosen[label] for label in range(len(CLASS_NAMES)) if label in chosen}

    EXAMPLE_DIR.mkdir(parents=True, exist_ok=True)
    metadata = []
    with zipfile.ZipFile(args.data) as archive:
        for label, record in sorted(chosen.items()):
            with archive.open(record.member) as handle:
                image = Image.open(handle).convert("RGB")
                image.thumbnail((args.size, args.size), Image.Resampling.LANCZOS)
                filename = f"{SLUGS[label]}.jpg"
                image.save(EXAMPLE_DIR / filename, quality=86, optimize=True)
                metadata.append(
                    {
                        "file": filename,
                        "label": CLASS_NAMES[label],
                        "source": record.member,
                    }
                )
    (EXAMPLE_DIR / "examples.json").write_text(
        json.dumps(metadata, indent=2), encoding="utf-8"
    )
    print(f"Wrote {len(metadata)} examples to {EXAMPLE_DIR}")


if __name__ == "__main__":
    main()
