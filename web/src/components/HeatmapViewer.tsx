import { useEffect, useRef, useState } from "react";

import { renderOverlay } from "../lib/cam";
import type { Copy } from "../lib/i18n";
import type { PreparedImage } from "../lib/preprocess";
import type { Prediction } from "../lib/types";

interface HeatmapViewerProps {
  prepared: PreparedImage;
  prediction: Prediction;
  copy: Copy;
}

export function HeatmapViewer({ prepared, prediction, copy }: HeatmapViewerProps) {
  const [view, setView] = useState<"heatmap" | "original">("heatmap");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setView("heatmap");
  }, [prepared, prediction]);

  useEffect(() => {
    if (view !== "heatmap") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const overlay = renderOverlay(prepared.imageData, prediction.cam);
    // Assigning width also resets the canvas state; always redraw after it.
    canvas.width = overlay.width;
    canvas.height = overlay.height;
    context.putImageData(overlay, 0, 0);
  }, [prepared, prediction, view]);

  return (
    <figure className="heatmap-figure">
      <div className="viewer-toolbar">
        <div className="segmented" role="group" aria-label={copy.heatmap.heatmap}>
          <button
            type="button"
            className={view === "heatmap" ? "is-active" : ""}
            onClick={() => setView("heatmap")}
            aria-pressed={view === "heatmap"}
          >
            {copy.heatmap.heatmap}
          </button>
          <button
            type="button"
            className={view === "original" ? "is-active" : ""}
            onClick={() => setView("original")}
            aria-pressed={view === "original"}
          >
            {copy.heatmap.original}
          </button>
        </div>
        <span className="viewer-note">{copy.heatmap.camNote}</span>
      </div>

      <div className="image-stage">
        {view === "heatmap" ? (
          <canvas
            ref={canvasRef}
            className="result-canvas"
            aria-label={copy.heatmap.aria}
          />
        ) : (
          <img
            className="result-canvas"
            src={prepared.previewUrl}
            alt={copy.heatmap.originalAria}
          />
        )}
      </div>

      <figcaption>
        <div className="legend-scale" aria-hidden="true" />
        <div className="legend-labels">
          <span>{copy.heatmap.low}</span>
          <span>{copy.heatmap.high}</span>
        </div>
        <p>{copy.heatmap.caption}</p>
      </figcaption>
    </figure>
  );
}
