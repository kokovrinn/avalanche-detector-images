# Notebooks

The original course notebooks were the reference implementation for this project. Their logic now
lives in the installable package under `src/avalanche_detector/`, so training, evaluation and export
can run in Colab, on a laptop or in CI without cell-order dependencies. The original notebooks are
not versioned in this repository.

Use [`colab_quickstart.ipynb`](colab_quickstart.ipynb) to reproduce the pipeline in Colab:

1. Install the package.
2. Download and verify the UIBK dataset.
3. Fine-tune ResNet-50 (GPU recommended).
4. Evaluate, export ONNX int8 and update the browser artifacts.

The equivalent command-line flow is:

```bash
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -e ".[train,dev]"
python scripts/download_data.py
python scripts/train.py --device cuda
python scripts/build_artifacts.py
```

The course checkpoint is not required to run the web app: the int8 ONNX model is committed under
`web/public/models/`.
