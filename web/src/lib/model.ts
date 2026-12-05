import * as ort from "onnxruntime-web/wasm";

import { computeCam } from "./cam";
import type { PreparedImage } from "./preprocess";
import type { FcWeights, ModelAssets, ModelCard, Prediction } from "./types";

const BASE = import.meta.env.BASE_URL;

export interface LoadProgress {
  loaded: number;
  total: number;
}

async function fetchWithProgress(
  url: string,
  onProgress?: (progress: LoadProgress) => void,
): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not fetch ${url} (${response.status})`);
  }
  const total = Number(response.headers.get("content-length") ?? 0);
  if (!response.body) {
    const buffer = new Uint8Array(await response.arrayBuffer());
    onProgress?.({ loaded: buffer.byteLength, total: buffer.byteLength });
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onProgress?.({ loaded, total });
    }
  }
  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function loadModelAssets(
  onModelProgress?: (progress: LoadProgress) => void,
): Promise<ModelAssets> {
  ort.env.wasm.wasmPaths = `${BASE}ort/`;
  ort.env.wasm.numThreads = window.crossOriginIsolated
    ? Math.min(4, navigator.hardwareConcurrency || 4)
    : 1;
  ort.env.logLevel = "error";

  const [modelBytes, fcResponse, cardResponse] = await Promise.all([
    fetchWithProgress(`${BASE}models/avalanche_resnet50_int8.onnx`, onModelProgress),
    fetch(`${BASE}models/fc_weights.json`),
    fetch(`${BASE}models/model_card.json`),
  ]);
  if (!fcResponse.ok || !cardResponse.ok) {
    throw new Error("Model metadata could not be loaded");
  }
  const fc = (await fcResponse.json()) as FcWeights;
  const card = (await cardResponse.json()) as ModelCard;

  const session = await ort.InferenceSession.create(modelBytes, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
    logSeverityLevel: 3,
  });

  return { session, fc, card };
}

export function softmax(logits: ArrayLike<number>): number[] {
  let maximum = -Infinity;
  for (let index = 0; index < logits.length; index += 1) {
    if (logits[index] > maximum) maximum = logits[index];
  }
  const values: number[] = [];
  let sum = 0;
  for (let index = 0; index < logits.length; index += 1) {
    const exp = Math.exp(logits[index] - maximum);
    values.push(exp);
    sum += exp;
  }
  return values.map((value) => value / sum);
}

function argmax(values: ArrayLike<number>): number {
  let best = 0;
  for (let index = 1; index < values.length; index += 1) {
    if (values[index] > values[best]) best = index;
  }
  return best;
}

export async function predict(
  assets: ModelAssets,
  prepared: PreparedImage,
  threshold = assets.fc.threshold ?? 0.5,
): Promise<Prediction> {
  const input = new ort.Tensor("float32", prepared.data, [1, 3, prepared.height, prepared.width]);
  const outputs = await assets.session.run({ input });
  const logits = outputs.logits?.data as Float32Array;
  const features = outputs.features?.data as Float32Array;
  const featureDims = outputs.features?.dims as readonly number[];
  const probabilities = softmax(logits);

  return buildPrediction(features, featureDims, probabilities, assets, threshold);
}

function buildPrediction(
  features: Float32Array,
  featureDims: readonly number[],
  probabilities: number[],
  assets: ModelAssets,
  threshold: number,
): Prediction {
  const avalancheProbability = 1 - probabilities[0];
  const isAvalanche = avalancheProbability >= threshold;
  const classIndex = isAvalanche ? argmax(probabilities.slice(1)) + 1 : 0;
  const avalancheTypeIndex = argmax(probabilities.slice(1)) + 1;
  const classes = assets.fc.class_names;

  const cam = computeCam(
    features,
    featureDims,
    assets.fc.weights,
    classIndex,
    assets.fc.img_size,
  );

  return {
    probabilities,
    classIndex,
    className: classes[classIndex],
    avalancheProbability,
    isAvalanche,
    threshold,
    avalancheTypeIndex,
    avalancheTypeName: classes[avalancheTypeIndex],
    cam,
    features,
    featureDims,
  };
}

export function reclassify(
  prediction: Prediction,
  assets: ModelAssets,
  threshold: number,
): Prediction {
  return buildPrediction(
    prediction.features,
    prediction.featureDims,
    prediction.probabilities,
    assets,
    threshold,
  );
}

export { BASE };
