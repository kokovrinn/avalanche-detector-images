"""Evaluate the PyTorch checkpoint and the exported ONNX model."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt
import numpy as np
import onnxruntime as ort
import pandas as pd
import torch
from PIL import Image
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)

from .config import (
    CHECKPOINT_PATH,
    CLASS_NAMES,
    DATASET_ZIP,
    DEFAULT_THRESHOLD,
    FIGURES_DIR,
    MODEL_CARD_PATH,
    ONNX_INT8_PATH,
    PROJECT_ROOT,
)
from .data import (
    index_archive,
    load_manifest,
    load_records_from_archive,
    records_for_manifest,
)
from .inference import (
    cam_from_features,
    gradcam,
    preprocess_image,
    render_overlay,
    softmax,
)
from .model import load_checkpoint

BLUE = "#1d4ed8"
ORANGE = "#ea580c"
GREEN = "#15803d"
SLATE = "#334155"


def _session(path: str | Path) -> ort.InferenceSession:
    return ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])


def _predict_pytorch(
    model: torch.nn.Module,
    images: np.ndarray,
    batch_size: int = 16,
) -> np.ndarray:
    probabilities: list[np.ndarray] = []
    for start in range(0, len(images), batch_size):
        batch = images[start : start + batch_size]
        tensors = torch.from_numpy(
            np.stack([preprocess_image(Image.fromarray(image))[0] for image in batch])
        )
        with torch.no_grad():
            logits, _ = model(tensors)
        probabilities.append(torch.softmax(logits, dim=1).numpy())
    return np.concatenate(probabilities)


def _predict_onnx(
    session: ort.InferenceSession,
    images: np.ndarray,
    batch_size: int = 16,
) -> np.ndarray:
    probabilities: list[np.ndarray] = []
    for start in range(0, len(images), batch_size):
        batch = images[start : start + batch_size]
        tensors = np.stack([preprocess_image(Image.fromarray(image))[0] for image in batch])
        logits = session.run(["logits"], {"input": tensors})[0]
        probabilities.append(softmax(logits))
    return np.concatenate(probabilities)


def _binary_metrics(labels: np.ndarray, probabilities: np.ndarray) -> dict:
    p_avalanche = 1.0 - probabilities[:, 0]
    binary_labels = (labels != 0).astype(int)
    predictions = (p_avalanche >= DEFAULT_THRESHOLD).astype(int)
    return {
        "accuracy": float(accuracy_score(binary_labels, predictions)),
        "precision": float(precision_score(binary_labels, predictions, zero_division=0)),
        "recall": float(recall_score(binary_labels, predictions, zero_division=0)),
        "f1": float(f1_score(binary_labels, predictions, zero_division=0)),
        "auc": float(roc_auc_score(binary_labels, p_avalanche)),
        "threshold": DEFAULT_THRESHOLD,
        "positive_labels": int(binary_labels.sum()),
        "negative_labels": int((1 - binary_labels).sum()),
    }


def _four_class_metrics(labels: np.ndarray, probabilities: np.ndarray) -> dict:
    predictions = probabilities.argmax(axis=1)
    report = classification_report(
        labels,
        predictions,
        labels=list(range(len(CLASS_NAMES))),
        target_names=list(CLASS_NAMES),
        output_dict=True,
        zero_division=0,
    )
    return {
        "accuracy": float(accuracy_score(labels, predictions)),
        "f1_macro": float(f1_score(labels, predictions, average="macro", zero_division=0)),
        "per_class": {
            name: {
                "precision": float(report[name]["precision"]),
                "recall": float(report[name]["recall"]),
                "f1": float(report[name]["f1-score"]),
                "support": int(report[name]["support"]),
            }
            for name in CLASS_NAMES
        },
    }


def _plot_confusion(labels: np.ndarray, probabilities: np.ndarray, output: Path) -> None:
    predictions = probabilities.argmax(axis=1)
    matrix = confusion_matrix(labels, predictions, labels=list(range(len(CLASS_NAMES))))
    fig, ax = plt.subplots(figsize=(6.4, 5.4))
    image = ax.imshow(matrix, cmap="Blues")
    fig.colorbar(image, ax=ax, fraction=0.046, pad=0.04)
    ax.set_xticks(range(len(CLASS_NAMES)))
    ax.set_yticks(range(len(CLASS_NAMES)))
    ax.set_xticklabels(CLASS_NAMES, rotation=25, ha="right")
    ax.set_yticklabels(CLASS_NAMES)
    ax.set_xlabel("Predicted class")
    ax.set_ylabel("True class")
    ax.set_title("Four-class confusion matrix")
    for row in range(matrix.shape[0]):
        for column in range(matrix.shape[1]):
            value = matrix[row, column]
            color = "white" if value > matrix.max() / 2 else SLATE
            ax.text(column, row, str(value), ha="center", va="center", color=color)
    fig.tight_layout()
    fig.savefig(output, dpi=160)
    plt.close(fig)


def _plot_roc(labels: np.ndarray, probabilities: np.ndarray, output: Path) -> None:
    binary_labels = (labels != 0).astype(int)
    p_avalanche = 1.0 - probabilities[:, 0]
    false_positive, true_positive, _ = roc_curve(binary_labels, p_avalanche)
    auc = roc_auc_score(binary_labels, p_avalanche)
    fig, ax = plt.subplots(figsize=(6.4, 5.0))
    ax.plot(false_positive, true_positive, color=BLUE, linewidth=2.2, label=f"AUC = {auc:.3f}")
    ax.plot([0, 1], [0, 1], color="#94a3b8", linestyle="--", linewidth=1)
    ax.set_xlabel("False positive rate")
    ax.set_ylabel("True positive rate")
    ax.set_title("Avalanche vs. no avalanche (test set)")
    ax.legend(loc="lower right")
    ax.grid(alpha=0.25)
    fig.tight_layout()
    fig.savefig(output, dpi=160)
    plt.close(fig)


def _plot_samples(
    images: np.ndarray,
    labels: np.ndarray,
    probabilities: np.ndarray,
    output: Path,
    seed: int = 42,
) -> None:
    rng = np.random.default_rng(seed)
    choices: list[int] = []
    for class_index in range(len(CLASS_NAMES)):
        indices = np.where(labels == class_index)[0]
        count = min(4, len(indices))
        choices.extend(rng.choice(indices, size=count, replace=False).tolist())

    columns = 4
    rows = int(np.ceil(len(choices) / columns))
    fig, axes = plt.subplots(rows, columns, figsize=(13, 3.4 * rows))
    axes = np.atleast_2d(axes)
    for ax in axes.ravel():
        ax.axis("off")
    for ax, index in zip(axes.ravel(), choices, strict=False):
        prediction = int(probabilities[index].argmax())
        p_avalanche = float(1.0 - probabilities[index, 0])
        ax.imshow(images[index])
        ax.set_title(
            f"True: {CLASS_NAMES[labels[index]]}\n"
            f"Pred: {CLASS_NAMES[prediction]} · p(avalanche)={p_avalanche:.2f}",
            fontsize=9,
        )
    fig.suptitle("Test predictions", fontsize=14)
    fig.tight_layout()
    fig.savefig(output, dpi=160)
    plt.close(fig)


def _plot_gradcam_vs_cam(
    model: torch.nn.Module,
    session: ort.InferenceSession,
    images: np.ndarray,
    labels: np.ndarray,
    probabilities: np.ndarray,
    output: Path,
) -> None:
    fc_weights = model.backbone.fc.weight.detach().cpu().numpy()
    chosen: list[int] = []
    for class_index in range(len(CLASS_NAMES)):
        candidates = np.where((labels == class_index) & (probabilities.argmax(axis=1) == class_index))[0]
        if len(candidates):
            chosen.append(int(candidates[0]))
    if not chosen:
        return

    fig, axes = plt.subplots(len(chosen), 3, figsize=(11, 3.7 * len(chosen)), squeeze=False)
    for row, index in enumerate(chosen):
        image = Image.fromarray(images[index])
        tensor = preprocess_image(image)
        grad_map, class_index, _ = gradcam(model, tensor, device="cpu")
        features = session.run(
            ["features"], {"input": tensor.astype(np.float32)}
        )[0]
        cam_map = cam_from_features(features, fc_weights, class_index)
        axes[row, 0].imshow(images[index])
        axes[row, 0].set_title(f"Input · true: {CLASS_NAMES[labels[index]]}", fontsize=9)
        axes[row, 1].imshow(render_overlay(image, grad_map))
        axes[row, 1].set_title("PyTorch Grad-CAM", fontsize=9)
        axes[row, 2].imshow(render_overlay(image, cam_map))
        axes[row, 2].set_title("ONNX CAM (browser method)", fontsize=9)
        for column in range(3):
            axes[row, column].axis("off")
    fig.suptitle("Grad-CAM vs. gradient-free CAM", fontsize=14)
    fig.tight_layout()
    fig.savefig(output, dpi=150)
    plt.close(fig)


def _robustness_table(source: Path) -> pd.DataFrame | None:
    if not source.exists():
        return None
    frame = pd.read_csv(source, encoding="utf-8-sig")
    required = {
        "operation",
        "accuracy_4class",
        "f1_macro_4class",
        "precision_detection",
        "recall_detection",
        "f1_detection",
        "delta_f1_detection",
    }
    if not required.issubset(frame.columns):
        return None
    return frame


def _plot_robustness(table: pd.DataFrame, output: Path) -> None:
    fig, ax = plt.subplots(figsize=(10.5, 4.6))
    x = np.arange(len(table))
    width = 0.38
    ax.bar(x - width / 2, table["f1_detection"], width, color=BLUE, label="Detection F1")
    ax.bar(x + width / 2, table["f1_macro_4class"], width, color=ORANGE, label="4-class F1 macro")
    ax.set_xticks(x)
    ax.set_xticklabels(table["operation"], rotation=20, ha="right")
    ax.set_ylim(0, 1.05)
    ax.set_ylabel("Score")
    ax.set_title("Robustness to image processing operations (source PyTorch run)")
    ax.legend()
    ax.grid(axis="y", alpha=0.25)
    fig.tight_layout()
    fig.savefig(output, dpi=160)
    plt.close(fig)


def evaluate(
    checkpoint: str | Path = CHECKPOINT_PATH,
    onnx_path: str | Path = ONNX_INT8_PATH,
    data_path: str | Path = DATASET_ZIP,
    manifest_path: str | Path | None = None,
    output_json: str | Path = Path("models/evaluation.json"),
    predictions_csv: str | Path = Path("docs/evidence/predictions_test.csv"),
) -> dict:
    manifest_path = manifest_path or PROJECT_ROOT / "docs" / "evidence" / "test_manifest.csv"
    records = index_archive(data_path)
    manifest = load_manifest(manifest_path)
    test_records = records_for_manifest(records, manifest)
    if not test_records:
        raise RuntimeError("No test images matched the prediction manifest")
    images, labels, kept = load_records_from_archive(data_path, test_records)
    print(f"Loaded {len(images)} test images")

    model, _ = load_checkpoint(checkpoint, device="cpu")
    pt_probabilities = _predict_pytorch(model, images)
    session = _session(onnx_path)
    onnx_probabilities = _predict_onnx(session, images)

    pt_predictions = pt_probabilities.argmax(axis=1)
    onnx_predictions = onnx_probabilities.argmax(axis=1)
    agreement = float((pt_predictions == onnx_predictions).mean())
    probability_mae = float(np.abs(pt_probabilities - onnx_probabilities).mean())
    probability_max = float(np.abs(pt_probabilities - onnx_probabilities).max())

    result = {
        "test_images": int(len(images)),
        "pytorch": {
            "four_class": _four_class_metrics(labels, pt_probabilities),
            "binary_detection": _binary_metrics(labels, pt_probabilities),
        },
        "onnx_int8": {
            "four_class": _four_class_metrics(labels, onnx_probabilities),
            "binary_detection": _binary_metrics(labels, onnx_probabilities),
        },
        "comparison": {
            "class_agreement": agreement,
            "probability_mae": probability_mae,
            "probability_max_abs_diff": probability_max,
        },
        "class_counts": {
            name: int((labels == index).sum()) for index, name in enumerate(CLASS_NAMES)
        },
        "files": {
            "checkpoint": Path(checkpoint).name,
            "onnx": Path(onnx_path).name,
            "manifest": Path(manifest_path).name,
        },
    }

    output_json = Path(output_json)
    output_json.parent.mkdir(parents=True, exist_ok=True)
    output_json.write_text(json.dumps(result, indent=2), encoding="utf-8")

    predictions_csv = Path(predictions_csv)
    predictions_csv.parent.mkdir(parents=True, exist_ok=True)
    pd.DataFrame(
        {
            "image": [Path(record.member).name for record in kept],
            "true_class": [CLASS_NAMES[label] for label in labels],
            "predicted_class": [CLASS_NAMES[index] for index in onnx_predictions],
            "p_avalanche": np.round(1.0 - onnx_probabilities[:, 0], 6),
            "correct": onnx_predictions == labels,
        }
    ).to_csv(predictions_csv, index=False, encoding="utf-8")

    FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    _plot_confusion(labels, onnx_probabilities, FIGURES_DIR / "evaluation_confusion.png")
    _plot_roc(labels, onnx_probabilities, FIGURES_DIR / "evaluation_roc.png")
    _plot_samples(images, labels, onnx_probabilities, FIGURES_DIR / "evaluation_samples.png")
    _plot_gradcam_vs_cam(
        model,
        session,
        images,
        labels,
        onnx_probabilities,
        FIGURES_DIR / "gradcam_vs_cam.png",
    )

    robustness = _robustness_table(PROJECT_ROOT / "docs" / "evidence" / "robustness.csv")
    if robustness is not None:
        Path("docs/evidence").mkdir(parents=True, exist_ok=True)
        robustness.to_csv("docs/evidence/robustness.csv", index=False)
        _plot_robustness(robustness, FIGURES_DIR / "robustness.png")
        result["robustness_source_pytorch"] = robustness.to_dict(orient="records")

    # Update the web model card with production metrics.
    if MODEL_CARD_PATH.exists():
        card = json.loads(MODEL_CARD_PATH.read_text(encoding="utf-8"))
        card.setdefault("metrics", {})
        card["metrics"]["production_onnx_int8"] = result["onnx_int8"]
        card["metrics"]["pytorch_checkpoint"] = result["pytorch"]
        card["metrics"]["pytorch_vs_onnx"] = result["comparison"]
        if robustness is not None:
            card["metrics"]["robustness_source_pytorch"] = robustness.to_dict(orient="records")
        MODEL_CARD_PATH.write_text(json.dumps(card, indent=2), encoding="utf-8")

    print(json.dumps(result, indent=2))
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", type=Path, default=CHECKPOINT_PATH)
    parser.add_argument("--onnx", type=Path, default=ONNX_INT8_PATH)
    parser.add_argument("--data", type=Path, default=DATASET_ZIP)
    parser.add_argument("--manifest", type=Path, default=None)
    parser.add_argument("--output", type=Path, default=Path("models/evaluation.json"))
    args = parser.parse_args()
    evaluate(
        checkpoint=args.checkpoint,
        onnx_path=args.onnx,
        data_path=args.data,
        manifest_path=args.manifest,
        output_json=args.output,
    )


if __name__ == "__main__":
    main()
