import { useRef, useState, type DragEvent } from "react";

import { BASE, type LoadProgress } from "../lib/model";
import type { ExampleImage } from "../lib/types";
import { UploadIcon } from "./Icons";

function shortLabel(label: string): string {
  if (label === "No avalanche") return "No avalanche";
  return label.replace("-snow", "").replace(" avalanche", "");
}

interface UploadPanelProps {
  examples: ExampleImage[];
  previewUrl: string | null;
  fileName: string | null;
  busy: boolean;
  modelReady: boolean;
  modelProgress: LoadProgress | null;
  onFile: (file: File) => void;
  onExample: (example: ExampleImage) => void;
}

export function UploadPanel({
  examples,
  previewUrl,
  fileName,
  busy,
  modelReady,
  modelProgress,
  onFile,
  onExample,
}: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const choose = () => inputRef.current?.click();

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  const progress =
    modelProgress && modelProgress.total > 0
      ? Math.min(100, Math.round((modelProgress.loaded / modelProgress.total) * 100))
      : null;

  return (
    <section className="panel upload-panel" aria-labelledby="upload-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">01 · Image</p>
          <h2 id="upload-title">Drop a mountain photo</h2>
        </div>
        {fileName ? <span className="file-chip">{fileName}</span> : null}
      </div>

      <div
        className={`dropzone ${dragging ? "is-dragging" : ""} ${previewUrl ? "has-preview" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={choose}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            choose();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label="Upload a mountain photograph"
      >
        {previewUrl ? (
          <img className="preview-image" src={previewUrl} alt="Selected mountain photograph" />
        ) : (
          <div className="dropzone-empty">
            <span className="upload-icon">
              <UploadIcon />
            </span>
            <strong>Choose a photo or drag it here</strong>
            <span>JPG, PNG or WebP · up to 12 MB</span>
          </div>
        )}
        {busy ? (
          <span className="busy-overlay" role="status">
            <span className="spinner" />
            Reading the mountain…
          </span>
        ) : null}
      </div>

      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = "";
        }}
      />

      {!modelReady ? (
        <div className="model-loading" role="status" aria-live="polite">
          <div className="model-loading-row">
            <span>Preparing the in-browser model</span>
            <span>{progress === null ? "24 MB" : `${progress}%`}</span>
          </div>
          <div className="progress-track">
            <span style={{ width: `${progress ?? 8}%` }} />
          </div>
          <p>The first visit downloads the quantized network once, then it stays cached.</p>
        </div>
      ) : null}

      <div className="examples">
        <p className="eyebrow">Or try a held-out example</p>
        <div className="example-grid">
          {examples.map((example) => (
            <button
              key={example.file}
              className="example-card"
              type="button"
              onClick={() => onExample(example)}
              disabled={busy}
              title={example.label}
              aria-label={`Try the ${example.label} example`}
            >
              <img src={`${BASE}examples/${example.file}`} alt={example.label} loading="lazy" />
              <span>{shortLabel(example.label)}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
