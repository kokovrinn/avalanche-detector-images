import type { CamResult } from "./cam";

export interface FcWeights {
  class_names: string[];
  img_size: number;
  mean: number[];
  std: number[];
  threshold: number;
  weights: number[][];
  bias: number[];
}

export interface ClassMetric {
  precision: number;
  recall: number;
  f1: number;
  support: number;
}

export interface EvaluationMetrics {
  four_class: {
    accuracy: number;
    f1_macro: number;
    per_class: Record<string, ClassMetric>;
  };
  binary_detection: {
    accuracy: number;
    precision: number;
    recall: number;
    f1: number;
    auc: number;
    threshold: number;
  };
}

export interface RobustnessRow {
  operation: string;
  accuracy_4class: number;
  f1_macro_4class: number;
  precision_detection: number;
  recall_detection: number;
  f1_detection: number;
  delta_f1_detection: number;
}

export interface ModelCard {
  name: string;
  version: string;
  architecture: string;
  input: { size: number; mean: number[]; std: number[]; layout: string };
  classes: string[];
  threshold: number;
  dataset: {
    name: string;
    doi: string;
    license: string;
    citation: string;
  };
  metrics: {
    source?: {
      source: string;
      split: string;
      images: { train: number; validation: number; test: number };
      epochs: number;
      best_epoch: number;
      four_class: { accuracy: number; f1_macro: number };
      binary_detection: {
        accuracy: number;
        precision: number;
        recall: number;
        f1: number;
        auc: number;
        threshold: number;
      };
    };
    production_onnx_int8?: EvaluationMetrics;
    pytorch_checkpoint?: EvaluationMetrics;
    pytorch_vs_onnx?: {
      class_agreement: number;
      probability_mae: number;
      probability_max_abs_diff: number;
    };
    robustness_source_pytorch?: RobustnessRow[];
  };
  artifacts: {
    onnx_int8: { file: string; bytes: number; sha256: string };
  };
  limitations: string[];
}

export interface ExampleImage {
  file: string;
  label: string;
  source: string;
}

export interface Prediction {
  probabilities: number[];
  classIndex: number;
  className: string;
  avalancheProbability: number;
  isAvalanche: boolean;
  threshold: number;
  avalancheTypeIndex: number;
  avalancheTypeName: string;
  cam: CamResult;
  features: Float32Array;
  featureDims: readonly number[];
}

export interface ModelAssets {
  session: import("onnxruntime-web").InferenceSession;
  fc: FcWeights;
  card: ModelCard;
}
