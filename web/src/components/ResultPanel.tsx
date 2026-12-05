import { renderOverlay } from "../lib/cam";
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
import { DownloadIcon, MountainIcon, RefreshIcon, ShieldIcon } from "./Icons";
import { ProbabilityBars } from "./ProbabilityBars";

interface ResultPanelProps {
  prediction: Prediction | null;
  prepared: PreparedImage | null;
  copy: Copy;
  locale: Locale;
  threshold: number;
  fileName: string | null;
  onThresholdChange: (threshold: number) => void;
  onReset: () => void;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function imageDataCanvas(data: ImageData): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = data.width;
  canvas.height = data.height;
  canvas.getContext("2d")?.putImageData(data, 0, 0);
  return canvas;
}

function timestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}

function buildResultPng(
  prepared: PreparedImage,
  prediction: Prediction,
  copy: Copy,
  locale: Locale,
  threshold: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1000;
  const context = canvas.getContext("2d");
  if (!context) return canvas;

  const classNames = CLASS_SLUGS.map((slug) => copy.classes[slug].full);
  const avalancheType = copy.classes[classSlugFromIndex(prediction.avalancheTypeIndex)].full;
  const original = imageDataCanvas(prepared.imageData);
  const overlay = imageDataCanvas(renderOverlay(prepared.imageData, prediction.cam));

  context.fillStyle = "#0b1526";
  context.fillRect(0, 0, 1200, 900);
  context.fillStyle = "#67e8f9";
  context.fillRect(40, 40, 40, 3);

  context.fillStyle = "#e8effa";
  context.font = "600 30px Inter, system-ui, sans-serif";
  context.fillText("Avalanche Detector", 40, 74);
  context.fillStyle = "#9aaac0";
  context.font = "14px Inter, system-ui, sans-serif";
  context.fillText(copy.result.pngSubtitle, 40, 104);

  context.fillStyle = prediction.isAvalanche ? "#fb7185" : "#34d399";
  context.font = "700 24px Inter, system-ui, sans-serif";
  context.fillText(
    prediction.isAvalanche ? copy.result.avalanche : copy.result.noAvalanche,
    40,
    146,
  );
  context.fillStyle = "#e8effa";
  context.font = "18px Inter, system-ui, sans-serif";
  context.fillText(
    `${copy.result.pAvalanche}: ${formatPercent(prediction.avalancheProbability, locale)}`,
    40,
    176,
  );
  context.fillStyle = "#9aaac0";
  context.font = "14px Inter, system-ui, sans-serif";
  context.fillText(
    prediction.isAvalanche
      ? copy.result.avalancheDetail(avalancheType)
      : copy.result.noAvalancheDetail(formatDecimal(threshold, locale, 2)),
    40,
    202,
  );

  context.fillStyle = "#9aaac0";
  context.font = "600 13px Inter, system-ui, sans-serif";
  context.fillText(copy.heatmap.original, 40, 238);
  context.fillText(copy.heatmap.heatmap, 660, 238);
  context.drawImage(original, 40, 252, 520, 520);
  context.drawImage(overlay, 660, 252, 520, 520);

  context.fillStyle = "#e8effa";
  context.font = "600 18px Inter, system-ui, sans-serif";
  context.fillText(copy.result.classProbabilities, 40, 814);
  classNames.forEach((name, index) => {
    const y = 842 + index * 22;
    const probability = prediction.probabilities[index] ?? 0;
    context.fillStyle = "#9aaac0";
    context.font = "14px Inter, system-ui, sans-serif";
    context.fillText(name, 40, y);
    context.fillStyle = "#1e3a5f";
    context.fillRect(370, y - 11, 560, 7);
    context.fillStyle = ["#64748b", "#2563eb", "#d97706", "#dc2626"][index];
    context.fillRect(370, y - 11, 560 * probability, 7);
    context.fillStyle = "#e8effa";
    context.fillText(formatPercent(probability, locale), 950, y);
  });

  context.fillStyle = "#64748b";
  context.font = "12px Inter, system-ui, sans-serif";
  context.fillText(copy.footer.credit, 40, 960);
  context.fillText(copy.result.exportDisclaimer, 760, 960);
  return canvas;
}

export function ResultPanel({
  prediction,
  prepared,
  copy,
  locale,
  threshold,
  fileName,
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

  const downloadPng = () => {
    const canvas = buildResultPng(prepared, prediction, copy, locale, threshold);
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `avalanche-result-${timestamp()}.png`);
    }, "image/png");
  };

  const downloadJson = () => {
    const payload = {
      model: "Avalanche Detector · ResNet-50 int8",
      generated_at: new Date().toISOString(),
      source_image: fileName,
      threshold,
      p_avalanche: prediction.avalancheProbability,
      verdict: avalanche ? copy.result.avalanche : copy.result.noAvalanche,
      predicted_class: copy.classes[classSlugFromIndex(prediction.classIndex)].full,
      probabilities: Object.fromEntries(
        classes.map((name, index) => [name, prediction.probabilities[index]]),
      ),
      disclaimer: copy.result.micro,
      credit: copy.footer.credit,
    };
    downloadBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
      `avalanche-result-${timestamp()}.json`,
    );
  };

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

      <div className="result-downloads">
        <button type="button" className="button-ghost" onClick={downloadPng}>
          <DownloadIcon />
          {copy.result.downloadPng}
        </button>
        <button type="button" className="button-ghost" onClick={downloadJson}>
          <DownloadIcon />
          {copy.result.downloadJson}
        </button>
      </div>

      <p className="micro-copy">{copy.result.micro}</p>
    </section>
  );
}
