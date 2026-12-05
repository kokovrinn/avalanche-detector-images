# Model artifacts

## Versioned artifacts

| File | Size | SHA-256 |
|---|---:|---|
| `web/public/models/avalanche_resnet50_int8.onnx` | 24,023,351 B | `594f160250b4b6013ce79d63c746c2c0bd24c806f3498cc2fccc50140b90aa60` |
| `web/public/models/fc_weights.json` | ~179 KB | `6df144e9c387e240008e1a9e7644f36fcddd107fce8be288c5986fdec1cb6097` |
| `web/public/models/model_card.json` | ~6.5 KB | regenerated on export/evaluation |

The ONNX int8 model is the deployment artifact used by the browser. It is a static QDQ
quantization of the fp32 export, with float outputs for `logits` and `features`.

`fc_weights.json` contains the final fully-connected weights and bias used to compute the CAM:

```json
{
  "class_names": ["No avalanche", "Glide avalanche", "Loose-snow avalanche", "Slab avalanche"],
  "weights": [[...2048 values...], [...], [...], [...]],
  "bias": [4 values],
  "threshold": 0.5
}
```

## Not versioned

| File | Reason |
|---|---|
| `models/checkpoints/avalanche_resnet50.pt` (94,379,441 B) | 94 MB; attach to a GitHub Release |
| `models/avalanche_resnet50.onnx` (94 MB) | generated locally for export/verification |
| `data/uibk_avalanches.zip` (3.4 GB) | dataset; download and verify |

The course checkpoint SHA-256 is:

```text
57a636a816b486d9ce4027e01e4291736e16602bee3eb01eb0d2eebaddc649be
```

## Regenerating the web artifacts

With the checkpoint at `models/checkpoints/avalanche_resnet50.pt` and the dataset at
`data/uibk_avalanches.zip`:

```bash
make artifacts
```

This runs:

1. `torch.onnx.export` for a fp32 model with `logits` and `features` outputs.
2. ONNX Runtime verification against PyTorch.
3. Static QDQ int8 quantization with 50 calibration images per class.
4. Copy of the int8 model to `web/public/models/`.
5. Evaluation of both models on the 491-image test manifest.
6. Update of the model card and figures.

To skip quantization during development:

```bash
python scripts/export_onnx.py --skip-quantize
```

## Releasing the checkpoint

The checkpoint is intentionally kept out of git. To share it:

```bash
gh release create v0.1.0 models/checkpoints/avalanche_resnet50.pt \
  --title "Avalanche Detector v0.1.0" \
  --notes "PyTorch ResNet-50 checkpoint used for the ONNX export."
```

Verify the checksum after downloading:

```bash
shasum -a 256 avalanche_resnet50.pt
```

## Model card

The machine-readable card is `web/public/models/model_card.json`; the human-readable version is
`docs/model_card.md`. The JSON is what the web application displays.
