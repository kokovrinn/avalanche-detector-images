import {
  CLASS_SLUGS,
  classSlugFromIndex,
  formatDecimal,
  formatPercent,
  type Copy,
  type Locale,
} from "../lib/i18n";
import type { PreparedImage } from "../lib/preprocess";
import type { Prediction } from "../lib/types";
import { HeatmapViewer } from "./HeatmapViewer";
import { MountainIcon, RefreshIcon, ShieldIcon } from "./Icons";
import { ProbabilityBars } from "./ProbabilityBars";

interface ResultPanelProps {
  prediction: Prediction | null;
  prepared: PreparedImage | null;
  copy: Copy;
  locale: Locale;
  threshold: number;
  onThresholdChange: (threshold: number) => void;
  onReset: () => void;
}

export function ResultPanel({
  prediction,
  prepared,
  copy,
  locale,
  threshold,
  onThresholdChange,
  onReset,
}: ResultPanelProps) {
  if (!prediction || !prepared) {
    return (
      <section className="panel result-panel empty-result" aria-labelledby="result-title">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">{copy.result.eyebrow}</p>
            <h2 id="result-title">{copy.result.title}</h2>
          </div>
        </div>
        <div className="empty-state">
          <span className="empty-mark">
            <MountainIcon />
          </span>
          <h3>{copy.result.emptyTitle}</h3>
          <p>{copy.result.emptyBody}</p>
          <ol>
            {copy.result.emptySteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  const avalanche = prediction.isAvalanche;
  const avalancheType = copy.classes[classSlugFromIndex(prediction.avalancheTypeIndex)].full;
  const classes = CLASS_SLUGS.map((slug) => copy.classes[slug].full);

  return (
    <section className="panel result-panel" aria-labelledby="result-title" aria-live="polite">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">{copy.result.eyebrow}</p>
          <h2 id="result-title">{copy.result.title}</h2>
        </div>
        <button type="button" className="button-ghost" onClick={onReset}>
          <RefreshIcon />
          {copy.result.newPhoto}
        </button>
      </div>

      <div className={`verdict ${avalanche ? "verdict-alert" : "verdict-clear"}`}>
        <span className="verdict-icon">
          {avalanche ? <ShieldIcon /> : <MountainIcon />}
        </span>
        <div>
          <p className="verdict-label">
            {avalanche ? copy.result.avalanche : copy.result.noAvalanche}
          </p>
          <p className="verdict-detail">
            {avalanche
              ? copy.result.avalancheDetail(avalancheType)
              : copy.result.noAvalancheDetail(formatDecimal(prediction.threshold, locale, 2))}
          </p>
        </div>
      </div>

      <div className="score-block">
        <div>
          <span className="score-label">{copy.result.pAvalanche}</span>
          <strong className="score-value">
            {formatPercent(prediction.avalancheProbability, locale)}
          </strong>
        </div>
        <div className="score-track" aria-hidden="true">
          <span style={{ width: `${prediction.avalancheProbability * 100}%` }} />
          <i style={{ left: `${prediction.threshold * 100}%` }} />
        </div>
        <p className="score-note">
          {copy.result.thresholdNote(formatDecimal(prediction.threshold, locale, 2))}
        </p>
      </div>

      <div className="threshold-control">
        <div className="threshold-heading">
          <label htmlFor="detection-threshold">{copy.result.thresholdLabel}</label>
          <output htmlFor="detection-threshold">{formatDecimal(threshold, locale, 2)}</output>
        </div>
        <input
          id="detection-threshold"
          type="range"
          min="0.1"
          max="0.9"
          step="0.05"
          value={threshold}
          onChange={(event) => onThresholdChange(Number(event.target.value))}
          aria-describedby="threshold-hint"
        />
        <p id="threshold-hint">{copy.result.thresholdHint(formatDecimal(0.5, locale, 2))}</p>
      </div>

      <HeatmapViewer prepared={prepared} prediction={prediction} copy={copy} />

      <div className="probability-block">
        <div className="section-label">
          <h3>{copy.result.classProbabilities}</h3>
          <span>{copy.result.softmax}</span>
        </div>
        <ProbabilityBars
          classes={classes}
          probabilities={prediction.probabilities}
          activeIndex={prediction.classIndex}
          ariaLabel={copy.result.classProbabilities}
          locale={locale}
        />
      </div>

      <p className="micro-copy">{copy.result.micro}</p>
    </section>
  );
}
