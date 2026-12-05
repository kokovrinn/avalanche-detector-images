"""Dataset download, indexing and split helpers.

The UIBK archive is read in place: images are never extracted to disk. This
keeps the repository small and makes the pipeline usable on machines with
limited storage.
"""

from __future__ import annotations

import contextlib
import hashlib
import io
import random
import re
import unicodedata
import zipfile
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageFile
from tqdm import tqdm

from .config import (
    CLASS_NAMES,
    DATASET_MD5,
    DATASET_URL,
    FOLDER_TO_INDEX,
    IMAGE_EXTENSIONS,
    IMG_SIZE,
    MAX_TRAIN_PER_CLASS,
    SEED,
    VAL_FRACTION,
)

ImageFile.LOAD_TRUNCATED_IMAGES = True

CLASS_TO_INDEX = {name: index for index, name in enumerate(CLASS_NAMES)}


@dataclass(frozen=True)
class ImageRecord:
    member: str
    stem: str
    label: int


def normalize_name(value: str) -> str:
    value = unicodedata.normalize("NFKD", value)
    value = value.encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]", "", value.lower())


def class_from_member(member: str) -> int | None:
    """Return the class index when a member lives in ``images/<class>/``."""
    path = Path(member)
    if "__MACOSX" in path.parts or path.suffix.lower() not in IMAGE_EXTENSIONS:
        return None
    parts = [normalize_name(part) for part in path.parts[:-1]]
    if "images" not in parts:
        return None
    position = len(parts) - 1 - parts[::-1].index("images")
    if position + 1 < len(parts):
        return FOLDER_TO_INDEX.get(parts[position + 1])
    return None


def index_archive(zip_path: str | Path) -> list[ImageRecord]:
    """Index every labelled image in the archive."""
    records: list[ImageRecord] = []
    with zipfile.ZipFile(zip_path) as archive:
        for info in archive.infolist():
            if info.is_dir():
                continue
            label = class_from_member(info.filename)
            if label is None:
                continue
            records.append(
                ImageRecord(
                    member=info.filename,
                    stem=Path(info.filename).stem.lower(),
                    label=label,
                )
            )
    if not records:
        raise FileNotFoundError(
            "No images found under images/<class>/ in the archive. "
            "Check that the file is the UIBK Avalanche Dataset."
        )
    if len({record.label for record in records}) < len(CLASS_NAMES):
        raise FileNotFoundError("The archive does not contain all four classes.")
    return records


def _read_name_list(archive: zipfile.ZipFile, member: str) -> set[str]:
    names: set[str] = set()
    with archive.open(member) as handle:
        for line in io.TextIOWrapper(handle, encoding="utf-8", errors="ignore"):
            for token in line.replace(",", " ").split():
                if Path(token).suffix.lower() in IMAGE_EXTENSIONS:
                    names.add(Path(token).stem.lower())
    return names


def read_official_lists(zip_path: str | Path) -> dict[str, set[str]]:
    lists: dict[str, set[str]] = {"train": set(), "test": set()}
    with zipfile.ZipFile(zip_path) as archive:
        for info in archive.infolist():
            name = Path(info.filename).name.lower()
            if name in {"train.txt", "test.txt"} and "__macosx" not in info.filename.lower():
                lists[name[:-4]] = _read_name_list(archive, info.filename)
    return lists


def split_records(
    records: list[ImageRecord],
    zip_path: str | Path,
    max_per_class: int = MAX_TRAIN_PER_CLASS,
    val_fraction: float = VAL_FRACTION,
    seed: int = SEED,
) -> tuple[list[ImageRecord], list[ImageRecord], list[ImageRecord], str]:
    """Reproduce the notebook split: official lists when usable, else 88/12."""
    import pandas as pd
    from sklearn.model_selection import train_test_split

    frame = pd.DataFrame(
        {"member": [r.member for r in records], "stem": [r.stem for r in records], "y": [r.label for r in records]}
    )
    lists = read_official_lists(zip_path)
    in_test = frame["stem"].isin(lists["test"])
    in_train = frame["stem"].isin(lists["train"])

    if in_test.sum() >= 50 and in_train.sum() >= 50:
        test_frame = frame[in_test]
        pool = frame[in_train & ~in_test]
        origin = "official train.txt / test.txt lists"
    else:
        pool, test_frame = train_test_split(
            frame, test_size=0.12, stratify=frame["y"], random_state=seed
        )
        origin = "stratified 88/12 split (official lists unavailable)"

    def limit_per_class(part):
        chunks = [
            group.sample(min(len(group), max_per_class), random_state=seed)
            for _, group in part.groupby("y")
        ]
        return pd.concat(chunks)

    pool = limit_per_class(pool)
    train_frame, val_frame = train_test_split(
        pool, test_size=val_fraction, stratify=pool["y"], random_state=seed
    )

    def to_records(part):
        return [
            ImageRecord(member=row.member, stem=row.stem, label=int(row.y))
            for row in part.itertuples()
        ]

    train = to_records(train_frame)
    val = to_records(val_frame)
    test = to_records(test_frame)
    assert not {r.stem for r in train} & {r.stem for r in test}
    assert not {r.stem for r in val} & {r.stem for r in test}
    return train, val, test, origin


def load_image_from_archive(
    archive: zipfile.ZipFile,
    member: str,
    size: int = IMG_SIZE,
) -> np.ndarray:
    with archive.open(member) as handle:
        image = Image.open(handle)
        with contextlib.suppress(Exception):
            image.draft("RGB", (size * 2, size * 2))
        image = image.convert("RGB").resize((size, size), Image.Resampling.LANCZOS)
        return np.asarray(image)


def load_records_from_archive(
    zip_path: str | Path,
    records: list[ImageRecord],
    size: int = IMG_SIZE,
) -> tuple[np.ndarray, np.ndarray, list[ImageRecord]]:
    images: list[np.ndarray] = []
    labels: list[int] = []
    kept: list[ImageRecord] = []
    with zipfile.ZipFile(zip_path) as archive:
        for record in tqdm(records, desc="Loading images", unit="image"):
            try:
                images.append(load_image_from_archive(archive, record.member, size=size))
                labels.append(record.label)
                kept.append(record)
            except Exception:
                continue
    return np.stack(images), np.asarray(labels, dtype=np.int64), kept


def load_manifest(csv_path: str | Path) -> dict[str, int]:
    """Read an English test manifest (``image``, ``true_class``) as basename -> index."""
    import pandas as pd

    frame = pd.read_csv(csv_path, encoding="utf-8-sig")
    if "image" not in frame.columns or "true_class" not in frame.columns:
        raise ValueError("Manifest must contain 'image' and 'true_class' columns")
    manifest: dict[str, int] = {}
    for row in frame.itertuples():
        label = CLASS_TO_INDEX.get(str(row.true_class))
        if label is None:
            continue
        manifest[Path(str(row.image)).stem.lower()] = label
    return manifest


def records_for_manifest(
    records: list[ImageRecord],
    manifest: dict[str, int],
) -> list[ImageRecord]:
    by_stem = {record.stem: record for record in records}
    selected: list[ImageRecord] = []
    for stem, label in manifest.items():
        record = by_stem.get(stem)
        if record is not None:
            selected.append(ImageRecord(record.member, record.stem, label))
    return selected


def calibration_records(
    records: list[ImageRecord],
    exclude_stems: set[str] | None = None,
    per_class: int = 50,
    seed: int = SEED,
) -> list[ImageRecord]:
    """Pick a small, class-balanced calibration subset for quantization."""
    exclude_stems = exclude_stems or set()
    rng = random.Random(seed)
    selected: list[ImageRecord] = []
    for label in range(len(CLASS_NAMES)):
        candidates = [r for r in records if r.label == label and r.stem not in exclude_stems]
        rng.shuffle(candidates)
        selected.extend(candidates[:per_class])
    rng.shuffle(selected)
    return selected


def md5_of_file(path: str | Path, chunk_size: int = 8 * 1024 * 1024) -> str:
    digest = hashlib.md5()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(chunk_size), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download_dataset(
    destination: str | Path,
    url: str = DATASET_URL,
    expected_md5: str = DATASET_MD5,
) -> Path:
    """Download and verify the 3.4 GB UIBK archive if needed."""
    import requests

    destination = Path(destination)
    destination.parent.mkdir(parents=True, exist_ok=True)
    if (
        destination.exists()
        and zipfile.is_zipfile(destination)
        and md5_of_file(destination) == expected_md5
    ):
        return destination

    partial = destination.with_suffix(destination.suffix + ".part")
    with requests.get(url, stream=True, timeout=120) as response:
        response.raise_for_status()
        total = int(response.headers.get("Content-Length", 0))
        with open(partial, "wb") as handle, tqdm(
            total=total, unit="B", unit_scale=True, desc="Downloading UIBK dataset"
        ) as progress:
            for chunk in response.iter_content(chunk_size=8 * 1024 * 1024):
                handle.write(chunk)
                progress.update(len(chunk))
    actual = md5_of_file(partial)
    if actual != expected_md5:
        partial.unlink(missing_ok=True)
        raise ValueError(f"MD5 mismatch: expected {expected_md5}, got {actual}")
    partial.replace(destination)
    return destination


def dataset_summary(records: list[ImageRecord]) -> dict[str, int]:
    counts = {name: 0 for name in CLASS_NAMES}
    for record in records:
        counts[CLASS_NAMES[record.label]] += 1
    return counts


__all__ = [
    "ImageRecord",
    "calibration_records",
    "class_from_member",
    "dataset_summary",
    "download_dataset",
    "index_archive",
    "load_image_from_archive",
    "load_manifest",
    "load_records_from_archive",
    "md5_of_file",
    "records_for_manifest",
    "split_records",
]
