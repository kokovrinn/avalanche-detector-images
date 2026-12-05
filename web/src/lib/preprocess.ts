// Browser-side preprocessing that mirrors the Python pipeline:
// EXIF-aware decode -> 256x256 RGB -> ImageNet normalization -> NCHW float32.

export interface PreparedImage {
  data: Float32Array;
  imageData: ImageData;
  width: number;
  height: number;
  previewUrl: string;
}

const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // Safari and some camera files need the fallback below.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function prepareImage(
  file: File,
  size = 256,
  mean = MEAN,
  std = STD,
): Promise<PreparedImage> {
  const source = await decode(file);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    throw new Error("Canvas 2D is not available in this browser");
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, size, size);
  const imageData = context.getImageData(0, 0, size, size);

  const data = new Float32Array(3 * size * size);
  const pixels = imageData.data;
  for (let index = 0; index < size * size; index += 1) {
    const offset = index * 4;
    for (let channel = 0; channel < 3; channel += 1) {
      const value = pixels[offset + channel] / 255;
      data[channel * size * size + index] = (value - mean[channel]) / std[channel];
    }
  }

  const previewCanvas = document.createElement("canvas");
  previewCanvas.width = size;
  previewCanvas.height = size;
  previewCanvas.getContext("2d")?.putImageData(imageData, 0, 0);

  if (source instanceof ImageBitmap) {
    source.close();
  }

  return {
    data,
    imageData,
    width: size,
    height: size,
    previewUrl: previewCanvas.toDataURL("image/jpeg", 0.9),
  };
}
