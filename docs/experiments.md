# Experiments

## Original course run

The reference run was executed in Google Colab on a Tesla T4 with the original course notebook. The
original notebooks are kept outside version control; the pipeline in `src/avalanche_detector` is the
maintained implementation.

| Item | Value |
|---|---|
| Dataset | UIBK Avalanche Dataset, 3.4 GB, MD5 verified |
| Training images | 1,331 (max 400 per class) |
| Validation images | 235 |
| Test images | 491 |
| Split | Stratified 88/12 fallback because official lists did not match |
| Epochs | 8 |
| Best epoch | 7 (validation macro F1) |
| Training time | ~1.3 min on T4 |
| Image size | 256 × 256 |

Reported metrics from that run:

| Metric | Value |
|---|---:|
| 4-class accuracy | 0.591 |
| 4-class macro F1 | 0.581 |
| Detection accuracy | 0.774 |
| Detection precision | 0.831 |
| Detection recall | 0.870 |
| Detection F1 | 0.850 |
| Detection AUC | 0.801 |

The detection errors were 111 of 491 images (22.6%). The notebook also produced a Grad-CAM panel and
a robustness table.

## Re-evaluation

The checkpoint and the int8 ONNX export were re-evaluated on the same 491-image manifest. The
checkpoint probabilities differ slightly from the original run because the test manifest was
matched by file name and preprocessing was centralized; the table below is the reproducible
reference.

| Metric | PyTorch checkpoint | ONNX int8 | Delta (int8 - PyTorch) |
|---|---:|---:|---:|
| 4-class accuracy | 0.589 | 0.605 | +0.016 |
| 4-class macro F1 | 0.578 | 0.585 | +0.007 |
| Detection accuracy | 0.774 | 0.780 | +0.006 |
| Detection precision | 0.831 | 0.829 | -0.002 |
| Detection recall | 0.870 | 0.884 | +0.014 |
| Detection F1 | 0.850 | 0.856 | +0.006 |
| Detection AUC | 0.801 | 0.772 | -0.029 |

Per-class results (onnx int8):

| Class | Precision | Recall | F1 | Support |
|---|---:|---:|---:|---:|
| No avalanche | 0.549 | 0.519 | 0.534 | 129 |
| Glide avalanche | 0.659 | 0.651 | 0.655 | 86 |
| Loose-snow avalanche | 0.400 | 0.640 | 0.492 | 50 |
| Slab avalanche | 0.696 | 0.628 | 0.660 | 226 |

Quantization parity:

- Class agreement: **83.7%** (`410 / 491` predictions).
- Mean absolute probability difference: **0.079**.
- Maximum absolute probability difference: **0.783**.

The aggregate metrics are stable, but the AUC drop and the 16.3% decision changes are real. The web
UI exposes the agreement figure instead of hiding it.

## Robustness

The original notebook applied the six image-processing operations from the lab to the test set and
measured the PyTorch checkpoint. The values below are the source run; they were not recomputed for
the int8 model.

| Operation | Detection F1 | 4-class F1 | Delta detection F1 |
|---|---:|---:|---:|
| Original | 0.850 | 0.581 | 0.000 |
| Mean filter (3×3) | 0.800 | 0.538 | -0.050 |
| Gaussian filter (5×5) | 0.773 | 0.512 | -0.077 |
| Median filter (5×5) | 0.648 | 0.437 | -0.202 |
| Rotation (15°) | 0.823 | 0.574 | -0.027 |
| Translation (15 px, 10 px) | 0.847 | 0.550 | -0.003 |
| Scaling (1.15×) | 0.847 | 0.579 | -0.003 |

The median filter is the most damaging operation: it removes the high-frequency texture and
fracture edges that distinguish avalanche classes. This is a useful negative result for the
write-up.

## Figures

- `docs/figures/evaluation_confusion.png` — 4-class confusion matrix (int8).
- `docs/figures/evaluation_roc.png` — detection ROC curve (int8).
- `docs/figures/evaluation_samples.png` — sample test predictions.
- `docs/figures/gradcam_vs_cam.png` — PyTorch Grad-CAM vs. browser CAM.
- `docs/figures/robustness.png` — robustness bars.
- `docs/evidence/predictions_test.csv` — per-image predictions.
- `docs/evidence/test_manifest.csv` — English test manifest used for evaluation.
- `docs/evidence/robustness.csv` — robustness table.

## Reproduce

```bash
make data
make evaluate          # uses the existing checkpoint; writes metrics and figures
make artifacts         # re-exports ONNX and updates the web model card
```

To retrain:

```bash
python scripts/train.py --device cuda   # or mps / cpu
```

The training command saves a checkpoint with the same schema as the course artifact. The checkpoint
is intentionally not versioned; attach it to a GitHub Release if you need to share it.
