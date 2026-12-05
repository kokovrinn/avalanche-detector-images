# Attribution

## Project author

**Monica Chambi Flores** — thesis project and owner of this implementation.

## Dataset

**UIBK Avalanche Dataset** (v0.0.1, 2023)

- University of Innsbruck (data curator)
- Lo.La Peak Solutions GmbH (data manager)
- Avalanche Warning Service Tyrol (data collector)
- Avalanche Warning Service Bavaria (data collector)

DOI: [10.48323/h07f4-qzd17](https://doi.org/10.48323/h07f4-qzd17)

License: Apache License 2.0.

The archive is downloaded by `scripts/download_data.py` and is never redistributed in this
repository. The MD5 published with the dataset is verified after download.

## Example photographs

The four images in `web/public/examples/` are held-out test images from the UIBK Avalanche Dataset,
selected because the int8 model classifies them correctly. They are distributed under the dataset's
Apache-2.0 license.

| File | Original member | Label |
|---|---|---|
| `none.jpg` | `images/none/2021-02-05 villgratental (7).jpg` | No avalanche |
| `glide.jpg` | `images/glide/2019-11-10 suedliches osttirol (1).jpg` | Glide avalanche |
| `loose.jpg` | `images/loose/2022-03-19 vorderer kesselkopf (72).jpg` | Loose-snow avalanche |
| `slab.jpg` | `images/slab/2017-05-10 nasswand (4).jpg` | Slab avalanche |

The source list is also stored in `web/public/examples/examples.json`.

## Pretrained weights

The ResNet-50 backbone was initialized with the ImageNet weights distributed by `torchvision`
(BSD-3-Clause). The fine-tuned checkpoint is a derivative of those weights and the UIBK dataset.

## Reference map

The mountain-regions panel uses the Natural Earth 1:110m land outline (public domain),
downloaded from the [Natural Earth Vector repository](https://github.com/nvkelso/natural-earth-vector).
The panel shows approximate geographic context only: it has no avalanche risk ratings and is not a
model output.

## Software

- PyTorch and torchvision — BSD-style licenses.
- ONNX and ONNX Runtime — Apache-2.0 / MIT.
- ONNX Runtime Web — MIT.
- React and Vite — MIT.
- Icons in `web/src/components/Icons.tsx` are original inline SVG drawings.
- No external font is loaded; the UI uses the system font stack.

## Course context

The original project was developed for a computer-vision lab. The maintained pipeline in
`src/avalanche_detector` refactors the notebook code; the original notebooks are not versioned in
this repository. See `notebooks/README.md`.
