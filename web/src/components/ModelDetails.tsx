import type { ModelCard, RobustnessRow } from "../lib/types";

interface ModelDetailsProps {
  card: ModelCard;
}

function percent(value: number | undefined): string {
  return value === undefined ? "—" : `${(value * 100).toFixed(1)}%`;
}

function fileSize(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

export function ModelDetails({ card }: ModelDetailsProps) {
  const production = card.metrics.production_onnx_int8;
  const source = card.metrics.source;
  const robustness: RobustnessRow[] = card.metrics.robustness_source_pytorch ?? [];
  const agreement = card.metrics.pytorch_vs_onnx?.class_agreement;

  const metrics = [
    {
      label: "4-class accuracy",
      value: percent(production?.four_class.accuracy ?? source?.four_class.accuracy),
      note: "exact release type",
    },
    {
      label: "Macro F1",
      value: percent(production?.four_class.f1_macro ?? source?.four_class.f1_macro),
      note: "balanced across classes",
    },
    {
      label: "Detection F1",
      value: percent(production?.binary_detection.f1 ?? source?.binary_detection.f1),
      note: "avalanche vs. none",
    },
    {
      label: "Detection AUC",
      value: percent(production?.binary_detection.auc ?? source?.binary_detection.auc),
      note: "ranking quality",
    },
  ];

  return (
    <section className="panel model-panel" id="model" aria-labelledby="model-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">03 · Model card</p>
          <h2 id="model-title">What is running, and how well</h2>
        </div>
        <span className="model-chip">ResNet-50 · int8 · {fileSize(card.artifacts.onnx_int8.bytes)}</span>
      </div>

      <p className="model-intro">
        A four-class ResNet-50 fine-tuned on the{" "}
        <a href={`https://doi.org/${card.dataset.doi}`} target="_blank" rel="noreferrer">
          UIBK Avalanche Dataset
        </a>{" "}
        ({card.dataset.license}). Production numbers below come from the quantized ONNX model on{" "}
        {production ? "491 held-out photographs" : "the original validation run"}.
      </p>

      <div className="metric-grid">
        {metrics.map((metric) => (
          <div className="metric-card" key={metric.label}>
            <span className="metric-value">{metric.value}</span>
            <span className="metric-label">{metric.label}</span>
            <span className="metric-note">{metric.note}</span>
          </div>
        ))}
      </div>

      <div className="model-notes">
        <p>
          <strong>Threshold:</strong> {card.threshold.toFixed(2)}.{" "}
          <strong>Input:</strong> {card.input.size}×{card.input.size} RGB.{" "}
          <strong>Classes:</strong> {card.classes.join(" · ")}.
        </p>
        {agreement !== undefined ? (
          <p>
            <strong>Quantization check:</strong> {percent(agreement)} of test predictions match the
            PyTorch checkpoint. Aggregate metrics are preserved; individual decisions can change
            after int8 quantization.
          </p>
        ) : null}
      </div>

      {robustness.length > 0 ? (
        <details className="robustness">
          <summary>Robustness to image processing (source PyTorch run)</summary>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Operation</th>
                  <th scope="col">Detection F1</th>
                  <th scope="col">4-class F1</th>
                  <th scope="col">Δ detection F1</th>
                </tr>
              </thead>
              <tbody>
                {robustness.map((row) => (
                  <tr key={row.operation}>
                    <td>{row.operation}</td>
                    <td>{row.f1_detection.toFixed(3)}</td>
                    <td>{row.f1_macro_4class.toFixed(3)}</td>
                    <td className={row.delta_f1_detection < 0 ? "delta-negative" : "delta-neutral"}>
                      {row.delta_f1_detection > 0 ? "+" : ""}
                      {row.delta_f1_detection.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="micro-copy">
            Smoothing filters reduce detection performance, especially the median filter. The
            production int8 model is evaluated separately on clean test images.
          </p>
        </details>
      ) : null}

      <div className="limitations">
        <h3>Limitations</h3>
        <ul>
          {card.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
        <p>
          Dataset: {card.dataset.name}. DOI{" "}
          <a href={`https://doi.org/${card.dataset.doi}`} target="_blank" rel="noreferrer">
            {card.dataset.doi}
          </a>
          . The archive is licensed under Apache-2.0; the web application is MIT.
        </p>
      </div>
    </section>
  );
}
