"""Download and verify the UIBK Avalanche Dataset."""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from avalanche_detector.config import DATASET_ZIP  # noqa: E402
from avalanche_detector.data import download_dataset, md5_of_file  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DATASET_ZIP)
    args = parser.parse_args()
    path = download_dataset(args.output)
    print(f"Dataset: {path}")
    print(f"MD5:     {md5_of_file(path)}")


if __name__ == "__main__":
    main()
