import type { PreparedImage } from "../lib/preprocess";
import type { Prediction } from "../lib/types";
import { HeatmapViewer } from "./HeatmapViewer";
import { MountainIcon, ShieldIcon } from "./Icons";
import { ProbabilityBars } from "./ProbabilityBars";

interface ResultPanelProps {
  prediction: Prediction | null;
  prepared: PreparedImage | null;
  classes: string[];
  onReset: () => void;
}

function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function ResultPanel({ prediction, prepared, classes, onReset }: ResultPanelProps) {
  if (!prediction || !prepared) {
    return (
      <section className="panel result-panel empty-result" aria-labelledby="result-title">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">02 · Reading</p>
            <h2 id="result-title">The model&apos;s read</h2>
          </div>
        </div>
        <div className="empty-state">
          <span className="empty-mark">
            <MountainIcon />
          </span>
          <h3>Nothing to read yet</h3>
          <p>
            Add a photograph and the classifier will return a verdict, four class probabilities and
            a heatmap of the regions that influenced its decision.
          </p>
          <ol>
            <li>Upload or pick an example.</li>
            <li>The image is resized and normalized locally.</li>
            <li>ResNet-50 runs through WebAssembly in this tab.</li>
          </ol>
        </div>
      </section>
    );
  }

  const avalanche = prediction.isAvalanche;
  return (
    <section className="panel result-panel" aria-labelledby="result-title" aria-live="polite">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">02 · Reading</p>
          <h2 id="result-title">The model&apos;s read</h2>
        </div>
        <button type="button" className="text-button" onClick={onReset}>
          New photo
        </button>
      </div>

      <div className={`verdict ${avalanche ? "verdict-alert" : "verdict-clear"}`}>
        <span className="verdict-icon">
          {avalanche ? <ShieldIcon /> : <MountainIcon />}
        </span>
        <div>
          <p className="verdict-label">{avalanche ? "Avalanche signature detected" : "No avalanche detected"}</p>
          <p className="verdict-detail">
            {avalanche
              ? `Most likely release type: ${prediction.avalancheTypeName}`
              : `P(avalanche) is below the ${prediction.threshold.toFixed(2)} decision threshold.`}
          </p>
        </div>
      </div>

      <div className="score-block">
        <div>
          <span className="score-label">P(avalanche)</span>
          <strong className="score-value">{percent(prediction.avalancheProbability)}</strong>
        </div>
        <div className="score-track" aria-hidden="true">
          <span style={{ width: percent(prediction.avalancheProbability) }} />
          <i style={{ left: percent(prediction.threshold) }} />
        </div>
        <p className="score-note">
          Threshold {prediction.threshold.toFixed(2)} · the score is the complement of the
          &ldquo;no avalanche&rdquo; class.
        </p>
      </div>

      <HeatmapViewer prepared={prepared} prediction={prediction} />

      <div className="probability-block">
        <div className="section-label">
          <h3>Class probabilities</h3>
          <span>softmax · 4 classes</span>
        </div>
        <ProbabilityBars
          classes={classes}
          probabilities={prediction.probabilities}
          activeIndex={prediction.classIndex}
        />
      </div>

      <p className="micro-copy">
        The verdict describes what this classifier sees in the whole photograph. It is not an
        official avalanche forecast and it cannot establish whether a slope is safe to cross.
      </p>
    </section>
  );
}
