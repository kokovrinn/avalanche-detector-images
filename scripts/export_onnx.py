"""Export the PyTorch checkpoint to ONNX (fp32 and int8)."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from avalanche_detector.export import main  # noqa: E402

if __name__ == "__main__":
    main()
