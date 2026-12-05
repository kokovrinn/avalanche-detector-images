import { useEffect, useRef, useState } from "react";

import { renderOverlay } from "../lib/cam";
import type { PreparedImage } from "../lib/preprocess";
import type { Prediction } from "../lib/types";

interface HeatmapViewerProps {
  prepared: PreparedImage;
  prediction: Prediction;
}

export function HeatmapViewer({ prepared, prediction }: HeatmapViewerProps) {
  const [view, setView] = useState<"heatmap" | "original">("heatmap");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const overlay = renderOverlay(prepared.imageData, prediction.cam);
    canvas.width = overlay.width;
    canvas.height = overlay.height;
    context.putImageData(overlay, 0, 0);
  }, [prepared, prediction]);

  return (
    <figure className="heatmap-figure">
      <div className="viewer-toolbar">
        <div className="segmented" role="group" aria-label="Image view">
          <button
            type="button"
            className={view === "heatmap" ? "is-active" : ""}
            onClick={() => setView("heatmap")}
          >
            Heatmap
          </button>
          <button
            type="button"
            className={view === "original" ? "is-active" : ""}
            onClick={() => setView("original")}
          >
            Original
          </button>
        </div>
        <span className="viewer-note">CAM · layer4</span>
      </div>

      <div className="image-stage">
        {view === "heatmap" ? (
          <canvas
            ref={canvasRef}
            className="result-canvas"
            aria-label="Class activation heatmap over the uploaded photograph"
          />
        ) : (
          <img className="result-canvas" src={prepared.previewUrl} alt="Uploaded mountain photograph" />
        )}
      </div>

      <figcaption>
        <div className="legend-scale" aria-hidden="true" />
        <div className="legend-labels">
          <span>Low influence</span>
          <span>High influence</span>
        </div>
        <p>
          Red and yellow areas contributed most to the classifier&apos;s score. The map explains the
          decision; it does not measure avalanche size or danger.
        </p>
      </figcaption>
    </figure>
  );
}
