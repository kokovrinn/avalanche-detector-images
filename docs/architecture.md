# Architecture

## Goals

1. Reproduce the course notebook outside Colab.
2. Serve the classifier publicly for free, with no inference server.
3. Keep the original photographs private.
4. Make the pipeline testable and explainable.

## Data flow

```text
                    ┌────────────────────────────────────────────┐
                    │ UIBK Avalanche Dataset (3.4 GB ZIP, MD5)   │
                    └──────────────────────┬─────────────────────┘
                                           │ read in place
                                           ▼
┌──────────────────────┐        ┌──────────────────────────────┐
│ src/avalanche_detector│──────►│ split: train / validation / test│
│ data.py              │        └──────────────┬───────────────┘
└──────────────────────┘                       │
                                               ▼
                                 ┌──────────────────────────┐
                                 │ train.py · ResNet-50      │
                                 │ CUDA / MPS / CPU          │
                                 └────────────┬─────────────┘
                                              │ checkpoint
                                              ▼
                                 ┌──────────────────────────┐
                                 │ export.py                │
                                 │ fp32 ONNX + int8 QDQ     │
                                 │ FC weights + model card  │
                                 └────────────┬─────────────┘
                                              │ committed artifacts
                                              ▼
                                 ┌──────────────────────────┐
                                 │ web/ · Vite + React + TS │
                                 │ ONNX Runtime Web (WASM)  │
                                 │ CAM in TypeScript        │
                                 └────────────┬─────────────┘
                                              │ static files
                                              ▼
                                 ┌──────────────────────────┐
                                 │ GitHub Pages / CDN       │
                                 └──────────────────────────┘
```

## Python package

| Module | Responsibility |
|---|---|
| `config.py` | Constants, class order, paths and environment overrides |
| `model.py` | ResNet-50 wrapper, device selection, checkpoint loading |
| `data.py` | ZIP indexing, official-list detection, split, calibration sampling |
| `inference.py` | Preprocessing, softmax, Grad-CAM, gradient-free CAM, overlay |
| `colormap.py` | Dependency-free Turbo-like colormap |
| `train.py` | Device-agnostic fine-tuning and validation |
| `evaluate.py` | Metrics, figures, ONNX parity and model-card update |
| `export.py` | ONNX export, verification, static quantization, web artifacts |

All paths can be overridden with `AVALANCHE_DATA_DIR` and `AVALANCHE_MODEL_DIR`, so the same code
runs on a laptop, in CI or in Colab.

## Checkpoint compatibility

The original notebook saved a bare `torchvision` state dict:

```python
{"state_dict": model.state_dict(), "img_size": 256, ...}
```

`load_checkpoint` accepts both the bare state dict and the wrapped payload, strips a `module.`
prefix, and adds the `backbone.` prefix required by the feature-returning wrapper. It never
downloads ImageNet weights at inference time.

## ONNX export

`export.py` wraps the model so it returns:

- `logits`: `[batch, 4]`
- `features`: `[batch, 2048, H, W]` (the `layer4` output; 8×8 at 256×256 input)

The export uses opset 17 and a dynamic batch axis. A fixed random tensor verifies that ONNX and
PyTorch logits and features agree within `1e-4`.

The fp32 model is 94 MB. For the browser, static QDQ int8 quantization reduces it to 24 MB. The
calibration set is 50 images per class, excluding the test manifest. The quantized model keeps float
outputs for both logits and features, so the browser can compute the CAM without dequantization
metadata.

## Browser pipeline

1. Fetch `avalanche_resnet50_int8.onnx`, `fc_weights.json` and `model_card.json`.
2. Decode the image with EXIF orientation, draw it to a 256×256 canvas and normalize to NCHW.
3. Run `session.run({ input })` with the WebAssembly execution provider.
4. Compute `P(avalanche) = 1 - softmax(logits)[0]`.
5. Select the most likely avalanche type among classes 1–3 when the threshold is exceeded.
6. Compute the CAM from `features` and `fc_weights` for the selected class.
7. Colorize the 8×8 CAM, resize it bilinearly to 256×256 and blend it with the original.

### Threads and isolation

ONNX Runtime Web uses multiple threads only when the page is cross-origin isolated. GitHub Pages
does not send COOP/COEP headers, so the app sets `numThreads = 1` there. Cloudflare Pages can send
the headers if multi-threaded WASM is desired. The single-thread path is covered by the Playwright
test.

### Why CAM instead of Grad-CAM?

Grad-CAM needs gradients and therefore a PyTorch runtime. For a ResNet with global average pooling,
the class logit is a linear function of the spatial feature map:

```text
logit_c = (1 / H·W) Σ_{i,j} Σ_k W[c, k] · A[k, i, j] + b_c
```

The CAM is the spatial decomposition of that sum. It is faithful to the classifier, needs no
gradients and costs a few thousand multiplications. The course Grad-CAM and the browser CAM are
compared side by side in `docs/figures/gradcam_vs_cam.png`.

## Artifact policy

| Artifact | Location | Versioned |
|---|---|---|
| PyTorch checkpoint (94 MB) | `models/checkpoints/avalanche_resnet50.pt` | No; release asset |
| fp32 ONNX (94 MB) | `models/avalanche_resnet50.onnx` | No |
| int8 ONNX (24 MB) | `web/public/models/avalanche_resnet50_int8.onnx` | Yes |
| FC weights for CAM | `web/public/models/fc_weights.json` | Yes |
| Model card / metrics | `web/public/models/model_card.json` | Yes |
| Dataset (3.4 GB) | `data/uibk_avalanches.zip` | No |
| Examples (4 JPEGs) | `web/public/examples/` | Yes |

The dataset is never redistributed. The committed model is the deployment artifact; the checkpoint
is available as a GitHub Release for reproducibility.

## Testing

- `pytest`: preprocessing, softmax, CAM, colormap, data indexing, ONNX artifact.
- `vitest`: CAM math, bilinear resize, colormap.
- Playwright: loads the real 24 MB model in Chromium, classifies all four examples, checks the
  mobile layout and asserts that the console is clean.

## Deployment

Static hosting only. GitHub Pages is the primary target; Cloudflare Pages is supported with a
different `VITE_BASE`. There is no server process, database, secret or runtime configuration
required to serve the demo. See [`deploy.md`](deploy.md).
