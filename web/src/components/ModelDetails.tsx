import {
  CLASS_SLUGS,
  formatDecimal,
  formatMegabytes,
  formatPercent,
  type Copy,
  type Locale,
} from "../lib/i18n";
import type { ModelCard, RobustnessRow } from "../lib/types";

interface ModelDetailsProps {
  card: ModelCard;
  copy: Copy;
  locale: Locale;
}

function percent(value: number | undefined, locale: Locale): string {
  return value === undefined ? "—" : formatPercent(value, locale);
}

function delta(value: number, locale: Locale): string {
  const formatted = formatDecimal(value, locale, 3);
  return value > 0 ? `+${formatted}` : formatted;
}

export function ModelDetails({ card, copy, locale }: ModelDetailsProps) {
  const production = card.metrics.production_onnx_int8;
  const source = card.metrics.source;
  const robustness: RobustnessRow[] = card.metrics.robustness_source_pytorch ?? [];
  const agreement = card.metrics.pytorch_vs_onnx?.class_agreement;

  const metrics = [
    {
      label: copy.model.metrics.accuracy,
      value: percent(production?.four_class.accuracy ?? source?.four_class.accuracy, locale),
      note: copy.model.metrics.accuracyNote,
    },
    {
      label: copy.model.metrics.macroF1,
      value: percent(production?.four_class.f1_macro ?? source?.four_class.f1_macro, locale),
      note: copy.model.metrics.macroF1Note,
    },
    {
      label: copy.model.metrics.detectionF1,
      value: percent(production?.binary_detection.f1 ?? source?.binary_detection.f1, locale),
      note: copy.model.metrics.detectionF1Note,
    },
    {
      label: copy.model.metrics.auc,
      value: percent(production?.binary_detection.auc ?? source?.binary_detection.auc, locale),
      note: copy.model.metrics.aucNote,
    },
  ];

  return (
    <section className="panel model-panel" id="model" aria-labelledby="model-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">{copy.model.eyebrow}</p>
          <h2 id="model-title">{copy.model.title}</h2>
        </div>
        <span className="model-chip">
          {copy.model.chip(formatMegabytes(card.artifacts.onnx_int8.bytes, locale))}
        </span>
      </div>

      <p className="model-intro">
        {copy.model.introBefore}{" "}
        <a href={`https://doi.org/${card.dataset.doi}`} target="_blank" rel="noreferrer">
          {card.dataset.name}
        </a>{" "}
        ({card.dataset.license}). {copy.model.introAfter}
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
          <strong>{copy.model.threshold}:</strong> {formatDecimal(card.threshold, locale, 2)}.{" "}
          <strong>{copy.model.input}:</strong> {card.input.size}×{card.input.size} RGB.{" "}
          <strong>{copy.model.classes}:</strong>{" "}
          {CLASS_SLUGS.map((slug) => copy.classes[slug].full).join(" · ")}.
        </p>
        {agreement !== undefined ? (
          <p>{copy.model.quantization(formatPercent(agreement, locale))}</p>
        ) : null}
      </div>

      {production ? (
        <details className="robustness per-class">
          <summary>{copy.model.perClassSummary}</summary>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">{copy.model.classColumn}</th>
                  <th scope="col">{copy.model.precision}</th>
                  <th scope="col">{copy.model.recall}</th>
                  <th scope="col">{copy.model.f1}</th>
                  <th scope="col">{copy.model.support}</th>
                </tr>
              </thead>
              <tbody>
                {card.classes.map((className, index) => {
                  const metrics = production.four_class.per_class[className];
                  if (!metrics) return null;
                  return (
                    <tr key={className}>
                      <td>{copy.classes[CLASS_SLUGS[index]].full}</td>
                      <td>{formatPercent(metrics.precision, locale)}</td>
                      <td>{formatPercent(metrics.recall, locale)}</td>
                      <td>{formatPercent(metrics.f1, locale)}</td>
                      <td>{metrics.support}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}

      {robustness.length > 0 ? (
        <details className="robustness">
          <summary>{copy.model.robustnessSummary}</summary>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">{copy.model.operation}</th>
                  <th scope="col">{copy.model.detectionF1}</th>
                  <th scope="col">{copy.model.fourClassF1}</th>
                  <th scope="col">{copy.model.delta}</th>
                </tr>
              </thead>
              <tbody>
                {robustness.map((row) => (
                  <tr key={row.operation}>
                    <td>{copy.model.operations[row.operation] ?? row.operation}</td>
                    <td>{formatDecimal(row.f1_detection, locale, 3)}</td>
                    <td>{formatDecimal(row.f1_macro_4class, locale, 3)}</td>
                    <td className={row.delta_f1_detection < 0 ? "delta-negative" : "delta-neutral"}>
                      {delta(row.delta_f1_detection, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="micro-copy">{copy.model.robustnessNote}</p>
        </details>
      ) : null}

      <div className="limitations">
        <h3>{copy.model.limitationsTitle}</h3>
        <ul>
          {copy.model.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
        </ul>
        <p>
          {copy.model.datasetLabel}: {card.dataset.name}. {copy.model.doiLabel}{" "}
          <a href={`https://doi.org/${card.dataset.doi}`} target="_blank" rel="noreferrer">
            {card.dataset.doi}
          </a>
          . {copy.model.datasetLicense}
        </p>
      </div>
    </section>
  );
}
