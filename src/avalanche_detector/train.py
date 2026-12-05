"""Reproducible fine-tuning of ResNet-50 on the UIBK Avalanche Dataset."""

from __future__ import annotations

import argparse
import json
import random
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
from PIL import Image
from sklearn.metrics import accuracy_score, f1_score
from torch.utils.data import DataLoader, Dataset
from torchvision import transforms as T

from .config import (
    BATCH_SIZE,
    CHECKPOINT_PATH,
    CLASS_NAMES,
    DATASET_ZIP,
    EPOCHS,
    IMAGENET_MEAN,
    IMAGENET_STD,
    IMG_SIZE,
    LR_BACKBONE,
    LR_HEAD,
    MAX_TRAIN_PER_CLASS,
    NUM_CLASSES,
    NUM_WORKERS,
    SEED,
    VAL_FRACTION,
    WEIGHT_DECAY,
)
from .data import index_archive, load_records_from_archive, split_records
from .model import build_resnet50, get_device


class AvalancheDataset(Dataset):
    def __init__(self, images: np.ndarray, labels: np.ndarray, transform) -> None:
        self.images = images
        self.labels = labels
        self.transform = transform

    def __len__(self) -> int:
        return len(self.images)

    def __getitem__(self, index: int):
        return self.transform(Image.fromarray(self.images[index])), int(self.labels[index])


def build_transforms():
    train_transform = T.Compose(
        [
            T.RandomResizedCrop(IMG_SIZE, scale=(0.7, 1.0), ratio=(0.9, 1.1)),
            T.RandomHorizontalFlip(),
            T.RandomAffine(degrees=15, translate=(0.06, 0.04), scale=(0.9, 1.15)),
            T.ColorJitter(brightness=0.2, contrast=0.2),
            T.ToTensor(),
            T.Normalize(IMAGENET_MEAN, IMAGENET_STD),
        ]
    )
    eval_transform = T.Compose(
        [T.ToTensor(), T.Normalize(IMAGENET_MEAN, IMAGENET_STD)]
    )
    return train_transform, eval_transform


def set_seed(seed: int) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


@torch.no_grad()
def evaluate_loader(model, loader, device: torch.device) -> dict:
    model.eval()
    probabilities: list[np.ndarray] = []
    labels: list[np.ndarray] = []
    for images, targets in loader:
        images = images.to(device, non_blocking=True)
        logits, _ = model(images)
        probabilities.append(torch.softmax(logits.float(), dim=1).cpu().numpy())
        labels.append(targets.numpy())
    probs = np.concatenate(probabilities)
    y = np.concatenate(labels)
    predictions = probs.argmax(axis=1)
    binary_y = (y != 0).astype(int)
    p_avalanche = 1.0 - probs[:, 0]
    binary_predictions = (p_avalanche >= 0.5).astype(int)
    return {
        "accuracy": float(accuracy_score(y, predictions)),
        "f1_macro": float(f1_score(y, predictions, average="macro", zero_division=0)),
        "f1_detection": float(
            f1_score(binary_y, binary_predictions, zero_division=0)
        ),
    }


def train(
    data_path: str | Path = DATASET_ZIP,
    output_path: str | Path = CHECKPOINT_PATH,
    epochs: int = EPOCHS,
    batch_size: int = BATCH_SIZE,
    max_per_class: int = MAX_TRAIN_PER_CLASS,
    device_name: str | None = None,
    seed: int = SEED,
) -> dict:
    set_seed(seed)
    device = get_device(device_name)
    print(f"Device: {device}")

    records = split_records(
        index_archive(data_path),
        data_path,
        max_per_class=max_per_class,
        val_fraction=VAL_FRACTION,
        seed=seed,
    )
    train_records, val_records, test_records, origin = records
    print(
        f"Split: train={len(train_records)} val={len(val_records)} "
        f"test={len(test_records)} ({origin})"
    )

    x_train, y_train, _ = load_records_from_archive(data_path, train_records, size=IMG_SIZE)
    x_val, y_val, _ = load_records_from_archive(data_path, val_records, size=IMG_SIZE)

    train_transform, eval_transform = build_transforms()
    loader_train = DataLoader(
        AvalancheDataset(x_train, y_train, train_transform),
        batch_size=batch_size,
        shuffle=True,
        num_workers=NUM_WORKERS,
        pin_memory=device.type == "cuda",
    )
    loader_val = DataLoader(
        AvalancheDataset(x_val, y_val, eval_transform),
        batch_size=batch_size,
        shuffle=False,
        num_workers=NUM_WORKERS,
        pin_memory=device.type == "cuda",
    )

    model = build_resnet50(pretrained=True).to(device)
    counts = np.bincount(y_train, minlength=NUM_CLASSES).astype(np.float64)
    class_weights = counts.sum() / (NUM_CLASSES * np.maximum(counts, 1))
    criterion = nn.CrossEntropyLoss(
        weight=torch.tensor(class_weights, dtype=torch.float32, device=device)
    )

    head_parameters = list(model.backbone.fc.parameters())
    head_ids = {id(parameter) for parameter in head_parameters}
    body_parameters = [
        parameter for parameter in model.parameters() if id(parameter) not in head_ids
    ]
    optimizer = torch.optim.AdamW(
        [
            {"params": body_parameters, "lr": LR_BACKBONE},
            {"params": head_parameters, "lr": LR_HEAD},
        ],
        weight_decay=WEIGHT_DECAY,
    )
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs)

    use_amp = device.type == "cuda"
    scaler = torch.amp.GradScaler("cuda", enabled=use_amp)

    history = {"loss": [], "val_accuracy": [], "val_f1_macro": [], "val_f1_detection": []}
    best_f1 = -1.0
    best_state: dict[str, torch.Tensor] | None = None
    best_epoch = 0
    started = time.time()

    for epoch in range(1, epochs + 1):
        model.train()
        total_loss = 0.0
        for images, targets in loader_train:
            images = images.to(device, non_blocking=True)
            targets = targets.to(device, non_blocking=True)
            optimizer.zero_grad(set_to_none=True)
            with torch.autocast(device_type="cuda", enabled=use_amp):
                logits, _ = model(images)
                loss = criterion(logits, targets)
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
            total_loss += float(loss.detach()) * len(images)
        scheduler.step()

        metrics = evaluate_loader(model, loader_val, device)
        average_loss = total_loss / len(x_train)
        history["loss"].append(average_loss)
        history["val_accuracy"].append(metrics["accuracy"])
        history["val_f1_macro"].append(metrics["f1_macro"])
        history["val_f1_detection"].append(metrics["f1_detection"])
        print(
            f"Epoch {epoch:02d}/{epochs} · loss {average_loss:.3f} · "
            f"val acc {metrics['accuracy']:.3f} · macro F1 {metrics['f1_macro']:.3f} · "
            f"detection F1 {metrics['f1_detection']:.3f}"
        )
        if metrics["f1_macro"] > best_f1:
            best_f1 = metrics["f1_macro"]
            best_epoch = epoch
            best_state = {key: value.detach().cpu().clone() for key, value in model.state_dict().items()}

    if best_state is None:
        raise RuntimeError("Training did not produce a checkpoint")

    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    torch.save(
        {
            "state_dict": best_state,
            "classes": list(CLASS_NAMES),
            "img_size": IMG_SIZE,
            "mean": list(IMAGENET_MEAN),
            "std": list(IMAGENET_STD),
            "threshold": 0.5,
            "metrics": {
                "best_epoch": best_epoch,
                "best_val_f1_macro": best_f1,
                "history": history,
                "split": origin,
                "train_size": int(len(x_train)),
                "val_size": int(len(x_val)),
            },
        },
        output_path,
    )
    print(f"Saved {output_path} · {time.time() - started:.1f} s · best epoch {best_epoch}")
    return {
        "checkpoint": str(output_path),
        "best_epoch": best_epoch,
        "best_val_f1_macro": best_f1,
        "history": history,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=DATASET_ZIP)
    parser.add_argument("--output", type=Path, default=CHECKPOINT_PATH)
    parser.add_argument("--epochs", type=int, default=EPOCHS)
    parser.add_argument("--batch-size", type=int, default=BATCH_SIZE)
    parser.add_argument("--max-per-class", type=int, default=MAX_TRAIN_PER_CLASS)
    parser.add_argument("--device", default=None, help="cpu, mps or cuda")
    parser.add_argument("--seed", type=int, default=SEED)
    args = parser.parse_args()
    result = train(
        data_path=args.data,
        output_path=args.output,
        epochs=args.epochs,
        batch_size=args.batch_size,
        max_per_class=args.max_per_class,
        device_name=args.device,
        seed=args.seed,
    )
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
