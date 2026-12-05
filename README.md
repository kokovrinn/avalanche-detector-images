# Avalanche Detector

**A ResNet-50 classifier for avalanche photographs that runs entirely in the browser.**

**Live demo:** https://kokovrinn.github.io/avalanche-detector-images/

The model estimates whether a mountain photograph contains an avalanche, classifies the release
type, and produces a class activation map (CAM) showing which regions influenced the decision.
There is no inference server: the ONNX model runs locally through WebAssembly, so images never
leave the device.

*Thesis project and maintained by **Monica Chambi Flores**.*

[![Avalanche Detector interface preview](docs/screenshots/preview.png)](https://kokovrinn.github.io/avalanche-detector-images/)

*Interface preview · [full desktop screenshot](docs/screenshots/desktop.png) · [light theme](docs/screenshots/light.png) · [reference zones](docs/screenshots/zones.png).*

[![Live demo](https://img.shields.io/badge/live%20demo-GitHub%20Pages-22d3ee)](https://kokovrinn.github.io/avalanche-detector-images/)
[![CI](https://github.com/kokovrinn/avalanche-detector-images/actions/workflows/ci.yml/badge.svg)](https://github.com/kokovrinn/avalanche-detector-images/actions/workflows/ci.yml)
[![Deploy](https://github.com/kokovrinn/avalanche-detector-images/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/kokovrinn/avalanche-detector-images/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-0f766e)](LICENSE)
[![Dataset: Apache-2.0](https://img.shields.io/badge/dataset-Apache--2.0-2563eb)](https://doi.org/10.48323/h07f4-qzd17)
[![Model: ONNX int8](https://img.shields.io/badge/model-ONNX%20int8-7c3aed)](web/public/models)

## What it does

- **Four classes:** no avalanche, glide avalanche, loose-snow avalanche, slab avalanche.
- **Binary verdict:** `P(avalanche) = 1 - P(no avalanche)` with a 0.50 decision threshold.
- **Adjustable operating point:** move the detection threshold in the UI and see the verdict and
  CAM update. The model-card metrics are reported at 0.50.
- **Explanation:** a gradient-free CAM computed from the `layer4` feature map and the final
  fully-connected weights.
- **Transparent model card:** per-class precision/recall/F1, robustness table and quantization
  agreement, all visible in the app.
- **Reference regions:** a qualitative world map of avalanche regions, clearly separated from the
  model output and restored from the original course demo.
- **Private by design:** preprocessing, inference and heatmaps all happen in the browser. There is
  no upload endpoint and no analytics.
- **Offline after the first visit:** a service worker precaches the app shell, ONNX model,
  WebAssembly runtime and examples. The manifest makes the app installable as a PWA.
- **Bilingual and accessible:** English and Spanish UI, light and dark themes, 85–125% font scaling
  with `A−` / `A+`, keyboard focus rings and reduced-motion support. Preferences persist in
  `localStorage`.
- **Mobile camera and export:** take a photo directly from the phone camera, and download the
  prediction as a PNG result card or a JSON summary.
- **Reproducible pipeline:** download, split, train, evaluate, export and browser demo are separate
  scripts with tests.

## Measured performance

These are honest numbers, not a product claim. The test set is the 491 held-out images used by the
original course run. The web model is the int8 ONNX export of the same ResNet-50 checkpoint.

| Metric | PyTorch checkpoint | ONNX int8 (web) |
|---|---:|---:|
| 4-class accuracy | 58.9% | 60.5% |
| 4-class macro F1 | 57.8% | 58.5% |
| Detection F1 (avalanche vs. none) | 85.0% | 85.6% |
| Detection AUC | 80.1% | 77.2% |

The int8 export agrees with the PyTorch checkpoint on **83.7%** of test images. Aggregate metrics
are preserved, but individual decisions can change after quantization. See
[`docs/model_card.md`](docs/model_card.md) and [`docs/experiments.md`](docs/experiments.md) for the
full evaluation, per-class results, confusion matrix and robustness table.

## How it works

```text
UIBK Avalanche Dataset (3.4 GB, read in place)
        │
        ▼
PyTorch ResNet-50 fine-tuning  ──►  avalanche_resnet50.pt
        │                                  │
        │                                  ├──► ONNX fp32 (94 MB, local)
        │                                  └──► ONNX int8 (24 MB, web)
        ▼
web/  Vite + React + TypeScript + ONNX Runtime Web
        │
        ▼
Static hosting (GitHub Pages / Cloudflare Pages)
```

The browser downloads the model once, normalizes the image on a canvas, runs the network with
ONNX Runtime Web and computes the CAM with a few matrix operations. The first visit transfers about
38 MB (24 MB model + 14 MB WebAssembly runtime); the service worker precaches the app shell, model
and runtime, so later visits work offline.

### Why not a Python server?

A 512 MB Render free instance is a poor fit for PyTorch + Grad-CAM, and a cold start would add a
minute of latency. Static hosting plus in-browser inference is free, has no server sleep cycle and
keeps the photographs private. The trade-off is that the first load is larger and very old phones
will be slower. The measured browser path is covered by a Playwright test.

## Quick start

### Web application

```bash
cd web
npm ci
npm run dev          # http://localhost:5173
```

The committed artifacts in `web/public/models/` make the app work without training:

- `avalanche_resnet50_int8.onnx` (24 MB)
- `fc_weights.json` (final layer weights for CAM)
- `model_card.json` (metrics and limitations)

Production preview:

```bash
npm run build
npm run preview      # http://localhost:4173
```

### Python pipeline

Requirements: Python 3.11+, [`uv`](https://docs.astral.sh/uv/), and Node 22+ for the web app.

```bash
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -e ".[train,dev]"

make data            # download the 3.4 GB UIBK archive and verify its MD5
make train           # ResNet-50 fine-tuning (CUDA, MPS or CPU)
make evaluate        # metrics, figures and prediction CSVs
make artifacts       # ONNX fp32 + int8 + web metadata
make examples        # refresh the four held-out examples
```

If you already have the course checkpoint, put it at
`models/checkpoints/avalanche_resnet50.pt` and skip `make train`. The checkpoint is not versioned;
see [`models/README.md`](models/README.md) for the artifact policy.

Verification:

```bash
make test            # pytest
cd web && npm test    # Vitest
cd web && npm run test:e2e  # Playwright + Chromium
```

## Repository layout

```text
src/avalanche_detector/   Python package: data, model, train, evaluate, export
scripts/                  CLI entry points and brand-asset generation
web/                      Vite + React + TypeScript browser application
web/public/models/        Committed ONNX int8, FC weights and model card
web/public/favicon.svg    Generated favicon and PWA-style icons
tests/                    Python unit and integration tests
docs/                     Architecture, model card, experiments, deployment
notebooks/                English Colab quickstart
.github/workflows/        CI and GitHub Pages deployment
models/checkpoints/       Local only (gitignored): PyTorch checkpoint
data/                     Local only (gitignored): UIBK archive
```

## Deployment

Repository: [kokovrinn/avalanche-detector-images](https://github.com/kokovrinn/avalanche-detector-images).

The included workflow builds the web app and publishes `web/dist` to GitHub Pages on every push to
`main`. Pages must be enabled once for the repository (Settings → Pages → Build and deployment →
GitHub Actions); after that the workflow handles every deploy.

1. Create a public GitHub repository and push this project.
2. In **Settings → Pages → Build and deployment**, choose **GitHub Actions**.
3. The `Deploy to GitHub Pages` workflow publishes the site. The workflow sets
   `VITE_BASE=/<repository-name>/` automatically.

For a custom domain or a user site (`<user>.github.io`), build with `VITE_BASE=/`. Cloudflare Pages
also works: root directory `web`, build command `npm run build`, output `web/dist`, and
`VITE_BASE=/`. Add COOP/COEP headers there if you want multi-threaded WebAssembly. Full notes:
[`docs/deploy.md`](docs/deploy.md).

## Model details

| Item | Value |
|---|---|
| Architecture | ResNet-50, ImageNet initialization, fine-tuned |
| Input | 256 × 256 RGB, ImageNet normalization |
| Classes | No avalanche · Glide · Loose-snow · Slab |
| Threshold | 0.50 on `1 - P(no avalanche)` |
| Training data | UIBK Avalanche Dataset (Apache-2.0) |
| Checkpoint | 94 MB PyTorch state dict (not versioned) |
| Web artifact | 24 MB ONNX int8 QDQ |
| Explainability | CAM from `layer4` features + FC weights |

**Grad-CAM vs. CAM.** The course notebook used Grad-CAM, which needs gradients. The browser uses the
gradient-free CAM identity for ResNet with global average pooling: the class logit is a linear
combination of the spatial feature map. The two maps are compared side by side in
[`docs/figures/gradcam_vs_cam.png`](docs/figures/gradcam_vs_cam.png).

## Limitations and responsible use

- The model labels the visible content of a single photograph. It does **not** detect buried
  victims, measure avalanche size, estimate slope stability or produce a forecast.
- It was trained on photographs from the Alps. Performance in the Andes or other snow climates is
  not established.
- The course run used a stratified 88/12 split because the official `test.txt` list did not match
  the archive subset; the result is not a leaderboard score.
- Robustness tests show that smoothing filters, especially a 5×5 median filter, reduce detection
  F1. The web app does not apply those filters.
- Do not use this project for operational decisions. Consult the official avalanche bulletin and
  qualified professionals.

## Dataset and citation

The dataset is the [UIBK Avalanche Dataset](https://doi.org/10.48323/h07f4-qzd17) (University of
Innsbruck, Lo.La Peak Solutions GmbH, Avalanche Warning Service Tyrol and Bavaria), licensed under
the Apache License 2.0.

```bibtex
@dataset{uibk_avalanches_2023,
  title     = {UIBK Avalanche Dataset},
  author    = {University of Innsbruck and {Lo.La Peak Solutions GmbH} and
               {Avalanche Warning Service Tyrol} and {Avalanche Warning Service Bavaria}},
  year      = {2023},
  doi       = {10.48323/h07f4-qzd17},
  publisher = {University of Innsbruck},
  license   = {Apache-2.0}
}
```

Example photographs in `web/public/examples/` are held-out test images from the same dataset. See
[`docs/ATTRIBUTION.md`](docs/ATTRIBUTION.md).

## Author

Developed by **Monica Chambi Flores** as part of a thesis project on computer vision for avalanche
detection. She owns and maintains this implementation.

## License

Code and documentation: MIT, copyright © 2026 Monica Chambi Flores. Dataset: Apache-2.0. The model
weights are distributed for research and demonstration; check the dataset license before commercial
use.
