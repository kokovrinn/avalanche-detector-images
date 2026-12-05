"""Export the PyTorch checkpoint to ONNX (fp32 and int8) for the browser."""

from __future__ import annotations

import argparse
import hashlib
import json
import shutil
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch
from onnxruntime.quantization import (
    CalibrationDataReader,
    CalibrationMethod,
    QuantFormat,
    QuantType,
    quantize_static,
)

from .config import (
    CHECKPOINT_PATH,
    CLASS_NAMES,
    DATASET_CITATION,
    DATASET_DOI,
    DATASET_ZIP,
    DEFAULT_THRESHOLD,
    FC_WEIGHTS_PATH,
    IMAGENET_MEAN,
    IMAGENET_STD,
    IMG_SIZE,
    MODEL_CARD_PATH,
    ONNX_FP32_PATH,
    ONNX_INT8_PATH,
    PROJECT_ROOT,
    WEB_ONNX_PATH,
)
from .data import (
    calibration_records,
    index_archive,
    load_image_from_archive,
    load_manifest,
)
from .inference import preprocess_array
from .model import load_checkpoint


def sha256_of_file(path: str | Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def export_fp32(checkpoint: str | Path, output: str | Path) -> torch.nn.Module:
    model, _ = load_checkpoint(checkpoint, device="cpu")
    model.eval()
    dummy = torch.randn(1, 3, IMG_SIZE, IMG_SIZE)
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    torch.onnx.export(
        model,
        dummy,
        output,
        input_names=["input"],
        output_names=["logits", "features"],
        dynamic_axes={
            "input": {0: "batch"},
            "logits": {0: "batch"},
            "features": {0: "batch"},
        },
        opset_version=17,
        do_constant_folding=True,
        dynamo=False,
    )
    return model


def verify_fp32(model: torch.nn.Module, onnx_path: str | Path, atol: float = 1e-4) -> None:
    session = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    sample = torch.randn(2, 3, IMG_SIZE, IMG_SIZE)
    with torch.no_grad():
        expected_logits, expected_features = model(sample)
    actual_logits, actual_features = session.run(None, {"input": sample.numpy()})
    if not np.allclose(expected_logits.numpy(), actual_logits, atol=atol, rtol=1e-4):
        raise AssertionError("ONNX logits do not match PyTorch")
    if not np.allclose(expected_features.numpy(), actual_features, atol=atol, rtol=1e-4):
        raise AssertionError("ONNX features do not match PyTorch")


class ArrayCalibrationReader(CalibrationDataReader):
    def __init__(self, batches: list[np.ndarray]) -> None:
        self._iterator = iter([{"input": batch.astype(np.float32)} for batch in batches])

    def get_next(self) -> dict[str, np.ndarray] | None:
        return next(self._iterator, None)


def build_calibration_batches(
    zip_path: str | Path,
    per_class: int = 50,
    exclude_stems: set[str] | None = None,
) -> list[np.ndarray]:
    import zipfile

    records = index_archive(zip_path)
    selected = calibration_records(
        records, exclude_stems=exclude_stems, per_class=per_class
    )
    batches: list[np.ndarray] = []
    with zipfile.ZipFile(zip_path) as archive:
        for record in selected:
            image = load_image_from_archive(archive, record.member, size=IMG_SIZE)
            batches.append(preprocess_array(image)[None, ...])
    if not batches:
        raise RuntimeError("No calibration images were loaded")
    return batches


def quantize_int8(
    fp32_path: str | Path,
    int8_path: str | Path,
    calibration_batches: list[np.ndarray],
) -> None:
    quantize_static(
        str(fp32_path),
        str(int8_path),
        ArrayCalibrationReader(calibration_batches),
        quant_format=QuantFormat.QDQ,
        per_channel=True,
        reduce_range=False,
        activation_type=QuantType.QUInt8,
        weight_type=QuantType.QInt8,
        calibrate_method=CalibrationMethod.MinMax,
        extra_options={"ActivationSymmetric": False, "WeightSymmetric": True},
    )


def write_fc_weights(model: torch.nn.Module, path: str | Path) -> None:
    fc = model.backbone.fc
    payload = {
        "class_names": list(CLASS_NAMES),
        "img_size": IMG_SIZE,
        "mean": list(IMAGENET_MEAN),
        "std": list(IMAGENET_STD),
        "threshold": DEFAULT_THRESHOLD,
        "weights": np.round(fc.weight.detach().cpu().numpy(), 8).tolist(),
        "bias": np.round(fc.bias.detach().cpu().numpy(), 8).tolist(),
    }
    Path(path).write_text(json.dumps(payload), encoding="utf-8")


def source_metrics() -> dict:
    path = CHECKPOINT_PATH.parent / "source_metrics_es.json"
    if not path.exists():
        return {}
    source = json.loads(path.read_text(encoding="utf-8"))
    return {
        "source": "PyTorch ResNet-50 checkpoint (original course run)",
        "split": source.get("particion_prueba"),
        "image_size": source.get("tamano_imagen"),
        "images": {
            "train": source.get("imagenes", {}).get("entrenamiento"),
            "validation": source.get("imagenes", {}).get("validacion"),
            "test": source.get("imagenes", {}).get("prueba"),
        },
        "epochs": source.get("epocas"),
        "best_epoch": source.get("mejor_epoca"),
        "four_class": {
            "accuracy": source.get("clasificacion_4_clases", {}).get("exactitud"),
            "f1_macro": source.get("clasificacion_4_clases", {}).get("f1_macro"),
        },
        "binary_detection": {
            "accuracy": source.get("deteccion", {}).get("exactitud"),
            "precision": source.get("deteccion", {}).get("precision"),
            "recall": source.get("deteccion", {}).get("sensibilidad"),
            "f1": source.get("deteccion", {}).get("f1"),
            "auc": source.get("deteccion", {}).get("auc"),
            "threshold": source.get("umbral_deteccion"),
        },
    }


def write_model_card(
    model: torch.nn.Module,
    int8_path: str | Path,
    output_path: str | Path,
) -> dict:
    int8_path = Path(int8_path)
    payload = {
        "name": "Avalanche Detector",
        "version": "0.1.0",
        "architecture": "ResNet-50 fine-tuned from ImageNet weights",
        "input": {
            "size": IMG_SIZE,
            "mean": list(IMAGENET_MEAN),
            "std": list(IMAGENET_STD),
            "layout": "NCHW",
        },
        "classes": list(CLASS_NAMES),
        "threshold": DEFAULT_THRESHOLD,
        "dataset": {
            "name": "UIBK Avalanche Dataset",
            "doi": DATASET_DOI,
            "license": "Apache-2.0",
            "citation": DATASET_CITATION,
        },
        "metrics": source_metrics(),
        "artifacts": {
            "onnx_int8": {
                "file": int8_path.name,
                "bytes": int8_path.stat().st_size,
                "sha256": sha256_of_file(int8_path),
            }
        },
        "limitations": [
            "Image-level classification only; the model does not localize or measure avalanches.",
            "Trained on photographs from the Alps; performance in the Andes is not established.",
            "The heatmap is an explanation of the classifier, not an avalanche severity map.",
            "The reported metrics come from a limited course run and are not an operational safety guarantee.",
        ],
    }
    Path(output_path).write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return payload


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", type=Path, default=CHECKPOINT_PATH)
    parser.add_argument("--data", type=Path, default=DATASET_ZIP)
    parser.add_argument("--skip-quantize", action="store_true")
    parser.add_argument("--calibration-per-class", type=int, default=50)
    args = parser.parse_args()

    model = export_fp32(args.checkpoint, ONNX_FP32_PATH)
    verify_fp32(model, ONNX_FP32_PATH)
    write_fc_weights(model, FC_WEIGHTS_PATH)
    print(f"fp32 ONNX: {ONNX_FP32_PATH} ({ONNX_FP32_PATH.stat().st_size / 1e6:.1f} MB)")

    if args.skip_quantize:
        write_model_card(model, ONNX_FP32_PATH, MODEL_CARD_PATH)
        return

    if not args.data.exists():
        raise FileNotFoundError(
            f"Calibration dataset not found: {args.data}. Run scripts/download_data.py first."
        )
    exclude: set[str] = set()
    manifest_path = PROJECT_ROOT / "docs" / "evidence" / "test_manifest.csv"
    if manifest_path.exists():
        exclude = set(load_manifest(manifest_path))
    batches = build_calibration_batches(
        args.data, per_class=args.calibration_per_class, exclude_stems=exclude
    )
    quantize_int8(ONNX_FP32_PATH, ONNX_INT8_PATH, batches)
    WEB_ONNX_PATH.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ONNX_INT8_PATH, WEB_ONNX_PATH)
    card = write_model_card(model, ONNX_INT8_PATH, MODEL_CARD_PATH)
    print(f"int8 ONNX: {ONNX_INT8_PATH} ({ONNX_INT8_PATH.stat().st_size / 1e6:.1f} MB)")
    print(f"Web copy:  {WEB_ONNX_PATH}")
    print(f"Model card: {MODEL_CARD_PATH}")
    print(json.dumps(card["artifacts"], indent=2))


if __name__ == "__main__":
    main()
