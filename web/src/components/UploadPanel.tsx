import { useRef, useState, type DragEvent } from "react";

import type { ClassSlug, Copy } from "../lib/i18n";
import { BASE, type LoadProgress } from "../lib/model";
import type { ExampleImage } from "../lib/types";
import { CameraIcon, CloseIcon, RefreshIcon, TrashIcon, UploadIcon } from "./Icons";

interface UploadPanelProps {
  copy: Copy;
  examples: ExampleImage[];
  previewUrl: string | null;
  fileName: string | null;
  busy: boolean;
  modelReady: boolean;
  modelProgress: LoadProgress | null;
  onFile: (file: File) => void;
  onExample: (example: ExampleImage) => void;
  onClear: () => void;
}

export function UploadPanel({
  copy,
  examples,
  previewUrl,
  fileName,
  busy,
  modelReady,
  modelProgress,
  onFile,
  onExample,
  onClear,
}: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const hasPreview = Boolean(previewUrl);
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
          <p className="eyebrow">{copy.upload.eyebrow}</p>
          <h2 id="upload-title">{copy.upload.title}</h2>
        </div>
        {fileName ? <span className="file-chip">{fileName}</span> : null}
      </div>

      <div
        className={`dropzone ${dragging ? "is-dragging" : ""} ${hasPreview ? "has-preview" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={hasPreview ? undefined : choose}
        onKeyDown={
          hasPreview
            ? undefined
            : (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  choose();
                }
              }
        }
        role={hasPreview ? undefined : "button"}
        tabIndex={hasPreview ? -1 : 0}
        aria-label={hasPreview ? undefined : copy.upload.choose}
      >
        {hasPreview ? (
          <>
            <img className="preview-image" src={previewUrl ?? ""} alt={copy.heatmap.originalAria} />
            <span className="preview-shade" aria-hidden="true" />
            <button
              className="clear-photo"
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onClear();
              }}
              disabled={busy}
              aria-label={copy.a11y.removePhoto}
              title={copy.a11y.removePhoto}
            >
              <CloseIcon />
            </button>
            <div className="preview-actions" onClick={(event) => event.stopPropagation()}>
              <button className="photo-action" type="button" onClick={choose} disabled={busy}>
                <RefreshIcon />
                {copy.upload.replace}
              </button>
              <button
                className="photo-action photo-action-danger"
                type="button"
                onClick={onClear}
                disabled={busy}
              >
                <TrashIcon />
                {copy.upload.remove}
              </button>
            </div>
          </>
        ) : (
          <div className="dropzone-empty">
            <span className="upload-icon">
              <UploadIcon />
            </span>
            <strong>{copy.upload.choose}</strong>
            <span>{copy.upload.hint}</span>
          </div>
        )}
        {busy ? (
          <span className="busy-overlay" role="status">
            <span className="spinner" />
            {copy.upload.reading}
          </span>
        ) : null}
      </div>

      {!hasPreview ? (
        <div className="upload-tools">
          <button
            className="camera-button"
            type="button"
            onClick={() => cameraRef.current?.click()}
            disabled={busy}
          >
            <CameraIcon />
            {copy.upload.camera}
          </button>
        </div>
      ) : null}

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
      <input
        ref={cameraRef}
        className="sr-only"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = "";
        }}
      />

      {!modelReady ? (
        <div className="model-loading" role="status" aria-live="polite">
          <div className="model-loading-row">
            <span>{copy.upload.loadingTitle}</span>
            <span>{progress === null ? copy.upload.loadingSize : `${progress}%`}</span>
          </div>
          <div className="progress-track">
            <span style={{ width: `${progress ?? 8}%` }} />
          </div>
          <p>{copy.upload.loadingHint}</p>
        </div>
      ) : null}

      <div className="examples">
        <p className="eyebrow">{copy.upload.examples}</p>
        <div className="example-grid">
          {examples.map((example) => {
            const slug = example.file.replace(/\.(jpg|jpeg|png)$/i, "") as ClassSlug;
            const label = copy.classes[slug]?.full ?? example.label;
            const short = copy.classes[slug]?.short ?? example.label;
            return (
              <button
                key={example.file}
                className="example-card"
                type="button"
                onClick={() => onExample(example)}
                disabled={busy}
                title={label}
                aria-label={copy.upload.exampleAria(label)}
              >
                <img src={`${BASE}examples/${example.file}`} alt={label} loading="lazy" />
                <span>{short}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
