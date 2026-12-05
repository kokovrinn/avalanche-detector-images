"""Export ONNX artifacts and evaluate them against the PyTorch checkpoint."""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from avalanche_detector.config import CHECKPOINT_PATH, DATASET_ZIP, ONNX_INT8_PATH  # noqa: E402
from avalanche_detector.evaluate import evaluate  # noqa: E402
from avalanche_detector.export import main as export_main  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=DATASET_ZIP)
    parser.add_argument("--checkpoint", type=Path, default=CHECKPOINT_PATH)
    parser.add_argument("--calibration-per-class", type=int, default=50)
    parser.add_argument("--skip-evaluate", action="store_true")
    args = parser.parse_args()

    sys.argv = [
        "export",
        "--data",
        str(args.data),
        "--checkpoint",
        str(args.checkpoint),
        "--calibration-per-class",
        str(args.calibration_per_class),
    ]
    export_main()

    if not args.skip_evaluate:
        evaluate(
            checkpoint=args.checkpoint,
            onnx_path=ONNX_INT8_PATH,
            data_path=args.data,
        )


if __name__ == "__main__":
    main()
