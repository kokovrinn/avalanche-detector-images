// Gradient-free class activation maps (CAM) for a ResNet with global average
// pooling. The class logit is a linear combination of the layer4 feature map,
// so no gradients are needed in the browser.

import { turboColor } from "./colormap";

export interface CamResult {
  size: number;
  values: Float32Array;
}

export function computeCam(
  features: Float32Array,
  dims: readonly number[],
  fcWeights: readonly number[][],
  classIndex: number,
  outputSize = 256,
): CamResult {
  if (dims.length !== 4) {
    throw new Error(`Expected 4D features, got ${dims.join("x")}`);
  }
  const [, channels, height, width] = dims;
  const weights = fcWeights[classIndex];
  if (!weights || weights.length !== channels) {
    throw new Error("FC weights do not match the feature channels");
  }

  const spatial = height * width;
  const raw = new Float32Array(spatial);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = y * width + x;
      let sum = 0;
      for (let channel = 0; channel < channels; channel += 1) {
        sum += weights[channel] * features[channel * spatial + offset];
      }
      raw[offset] = Math.max(0, sum);
    }
  }

  let minimum = Infinity;
  let maximum = -Infinity;
  for (const value of raw) {
    if (value < minimum) minimum = value;
    if (value > maximum) maximum = value;
  }
  const range = Math.max(maximum - minimum, 1e-8);
  for (let index = 0; index < raw.length; index += 1) {
    raw[index] = (raw[index] - minimum) / range;
  }

  return {
    size: outputSize,
    values: bilinearResize(raw, width, height, outputSize, outputSize),
  };
}

export function bilinearResize(
  source: Float32Array,
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): Float32Array {
  const output = new Float32Array(targetWidth * targetHeight);
  const xScale = sourceWidth > 1 ? (sourceWidth - 1) / Math.max(targetWidth - 1, 1) : 0;
  const yScale = sourceHeight > 1 ? (sourceHeight - 1) / Math.max(targetHeight - 1, 1) : 0;
  for (let y = 0; y < targetHeight; y += 1) {
    const sourceY = y * yScale;
    const y0 = Math.floor(sourceY);
    const y1 = Math.min(y0 + 1, sourceHeight - 1);
    const wy = sourceY - y0;
    for (let x = 0; x < targetWidth; x += 1) {
      const sourceX = x * xScale;
      const x0 = Math.floor(sourceX);
      const x1 = Math.min(x0 + 1, sourceWidth - 1);
      const wx = sourceX - x0;
      const top =
        source[y0 * sourceWidth + x0] * (1 - wx) +
        source[y0 * sourceWidth + x1] * wx;
      const bottom =
        source[y1 * sourceWidth + x0] * (1 - wx) +
        source[y1 * sourceWidth + x1] * wx;
      output[y * targetWidth + x] = top * (1 - wy) + bottom * wy;
    }
  }
  return output;
}

export function renderOverlay(
  image: ImageData,
  cam: CamResult,
  alpha = 0.45,
): ImageData {
  const output = new ImageData(cam.size, cam.size);
  const source = image.data;
  const target = output.data;
  for (let index = 0; index < cam.values.length; index += 1) {
    const [red, green, blue] = turboColor(cam.values[index]);
    const offset = index * 4;
    target[offset] = source[offset] * (1 - alpha) + red * alpha;
    target[offset + 1] = source[offset + 1] * (1 - alpha) + green * alpha;
    target[offset + 2] = source[offset + 2] * (1 - alpha) + blue * alpha;
    target[offset + 3] = 255;
  }
  return output;
}
