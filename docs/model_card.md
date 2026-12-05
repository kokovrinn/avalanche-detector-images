# Model card · Avalanche Detector

## Overview

| Field | Value |
|---|---|
| Author | Monica Chambi Flores (thesis project) |
| Model | ResNet-50 fine-tuned from ImageNet weights |
| Task | Image-level 4-class classification and binary avalanche detection |
| Input | 256 × 256 RGB, ImageNet mean/std |
| Output | 4 class probabilities, `P(avalanche) = 1 - P(no avalanche)`, CAM heatmap |
| Threshold | 0.50 |
| Web artifact | `web/public/models/avalanche_resnet50_int8.onnx` (24.0 MB, int8 QDQ) |
| Checkpoint | `models/checkpoints/avalanche_resnet50.pt` (94 MB, not versioned) |
| Dataset | UIBK Avalanche Dataset, DOI `10.48323/h07f4-qzd17`, Apache-2.0 |
| Code license | MIT |

## Intended use

- Educational demonstrations of image classification and explainability.
- Research prototyping for avalanche photo triage.
- A public, privacy-preserving browser demo.

## Out of scope

- Operational avalanche forecasting, route selection or rescue decisions.
- Localization, segmentation, size estimation or severity scoring.
- Detecting buried victims or estimating snowpack stability.
- Use outside the visual domain of the training data, especially the Andes.

The output is a statement about pixels, not about the mountain.

## Training data and split

The UIBK Avalanche Dataset contains 4,090 labelled photographs from the Alps (winters 2000/01 to
2021/22). The four labels are `none`, `glide`, `loose` and `slab`.

The original course run used a maximum of 400 images per class and a stratified 88/12 split because
the official `train.txt` / `test.txt` lists did not cover the selected subset. The resulting split
was:

| Split | Images |
|---|---:|
| Training | 1,331 |
| Validation | 235 |
| Test | 491 |

Class distribution in the test set: no avalanche 129, glide 86, loose-snow 50, slab 226. The
imbalance is reflected in the per-class metrics below.

## Training recipe

- ResNet-50 initialized with ImageNet weights.
- Cross-entropy with class weights inversely proportional to training frequency.
- AdamW: backbone learning rate `1e-4`, head `1e-3`, weight decay `1e-4`.
- Cosine annealing, batch size 32.
- 8 epochs on a Tesla T4; the best validation macro-F1 was at epoch 7.
- Augmentation: random resized crop, horizontal flip, rotation ±15°, translation, scaling, color
  jitter.
- Input images resized to 256 × 256 with Lanczos resampling.

Training is reproducible with `python scripts/train.py --device cuda|mps|cpu`.

## Evaluation

Test set: 491 held-out images. The web artifact was evaluated on the same image manifest as the
checkpoint.

| Metric | PyTorch checkpoint | ONNX int8 (web) |
|---|---:|---:|
| 4-class accuracy | 0.589 | 0.605 |
| 4-class macro F1 | 0.578 | 0.585 |
| Detection accuracy | 0.774 | 0.780 |
| Detection precision | 0.831 | 0.829 |
| Detection recall | 0.870 | 0.884 |
| Detection F1 | 0.850 | 0.856 |
| Detection AUC | 0.801 | 0.772 |

Per-class results for the web int8 model:

| Class | Precision | Recall | F1 | Support |
|---|---:|---:|---:|---:|
| No avalanche | 0.549 | 0.519 | 0.534 | 129 |
| Glide avalanche | 0.659 | 0.651 | 0.655 | 86 |
| Loose-snow avalanche | 0.400 | 0.640 | 0.492 | 50 |
| Slab avalanche | 0.696 | 0.628 | 0.660 | 226 |

Quantization comparison:

- Class agreement between PyTorch and ONNX int8: **83.7%**.
- Mean absolute probability difference: **0.079**.
- Maximum absolute probability difference: **0.783**.
- AUC drops from 0.801 to 0.772; the aggregate F1 is preserved.

The complete table, confusion matrix, ROC curve and sample predictions are in
[`docs/experiments.md`](experiments.md) and `docs/figures/`.

## Quantization

The web model is a static QDQ int8 export:

- 200 calibration images (50 per class), excluding the test manifest.
- Per-channel weights, `QInt8` weights, `QUInt8` activations.
- MinMax calibration, symmetric weights, asymmetric activations.
- ONNX Runtime Web executes the model with the WebAssembly execution provider.

Quantization is not lossless. The UI reports the class agreement explicitly. If exact parity with
the checkpoint matters, use the fp32 export (`models/avalanche_resnet50.onnx`, 94 MB) instead.

## Explainability

The browser computes a class activation map from the `layer4` feature map and the final
fully-connected weights:

```text
CAM_c(i, j) = ReLU( Σ_k W[c, k] · A[k, i, j] )
```

This is the gradient-free CAM identity for a ResNet with global average pooling. Grad-CAM uses
gradients and was used in the course notebook; the two maps are compared in
`docs/figures/gradcam_vs_cam.png`. The heatmap explains the classifier's score; it is not a
severity map.

## Limitations

1. **Domain shift.** Training photographs are from the Alps. Andes snow, lighting and terrain are
   not represented.
2. **Small, imbalanced test set.** The loose-snow class has only 50 test images; its F1 is the
   lowest and has wide uncertainty.
3. **Image-level labels.** The model sees the whole photograph. Small or distant avalanches can be
   missed; rocks, clouds and glare can trigger false positives.
4. **Quantization changes decisions.** 16.3% of test predictions differ from the checkpoint.
5. **No official test split.** The course run used a stratified 88/12 split, not the official
   `test.txt` list. The numbers are useful for comparison, not for a leaderboard.
6. **Course-scale training.** Only 400 images per class and 8 epochs were used. The model is a
   baseline, not a tuned production system.

## Ethical and safety considerations

- Always defer to official avalanche bulletins and qualified professionals.
- Do not use the demo to justify entering avalanche terrain.
- The dataset contains field photographs from public warning services; follow the Apache-2.0
  attribution requirements.
- Images are processed locally in the browser and are not uploaded or stored by the app.

## Citation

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
