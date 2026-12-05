"""Evaluate the PyTorch checkpoint and the exported ONNX model."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from avalanche_detector.evaluate import main  # noqa: E402

if __name__ == "__main__":
    main()
