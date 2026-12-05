import { useCallback, useEffect, useRef, useState } from "react";

import { ModelDetails } from "./components/ModelDetails";
import { GitHubIcon, MountainIcon, ShieldIcon, SparkIcon } from "./components/Icons";
import { ResultPanel } from "./components/ResultPanel";
import { UploadPanel } from "./components/UploadPanel";
import { BASE, loadModelAssets, predict, type LoadProgress } from "./lib/model";
import { prepareImage, type PreparedImage } from "./lib/preprocess";
import type { ExampleImage, ModelAssets, Prediction } from "./lib/types";

const MAX_BYTES = 12 * 1024 * 1024;
const REPOSITORY_URL =
  import.meta.env.VITE_REPO_URL ?? "https://github.com/kokovrinn/avalanche-detector-images";
const DEFAULT_CLASSES = [
  "No avalanche",
  "Glide avalanche",
  "Loose-snow avalanche",
  "Slab avalanche",
];

export default function App() {
  const [assets, setAssets] = useState<ModelAssets | null>(null);
  const [modelError, setModelError] = useState<string | null>(null);
  const [modelProgress, setModelProgress] = useState<LoadProgress | null>(null);
  const [examples, setExamples] = useState<ExampleImage[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [prepared, setPrepared] = useState<PreparedImage | null>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingFile = useRef<File | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadModelAssets((progress) => {
      if (!cancelled) setModelProgress(progress);
    })
      .then((loaded) => {
        if (!cancelled) setAssets(loaded);
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setModelError(cause instanceof Error ? cause.message : "The model could not be loaded");
        }
      });

    fetch(`${BASE}examples/examples.json`)
      .then((response) => (response.ok ? response.json() : []))
      .then((data: ExampleImage[]) => {
        if (!cancelled) setExamples(data);
      })
      .catch(() => {
        if (!cancelled) setExamples([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const processFile = useCallback(
    async (nextFile: File) => {
      if (!nextFile.type.startsWith("image/")) {
        setError("That file is not an image. Try a JPG, PNG or WebP photograph.");
        return;
      }
      if (nextFile.size > MAX_BYTES) {
        setError("The image is larger than 12 MB. Resize it and try again.");
        return;
      }

      setError(null);
      setFile(nextFile);
      setBusy(true);
      setPrediction(null);

      try {
        const image = await prepareImage(
          nextFile,
          assets?.card.input.size ?? 256,
          assets?.card.input.mean,
          assets?.card.input.std,
        );
        setPrepared(image);
        if (!assets) {
          pendingFile.current = nextFile;
          return;
        }
        const result = await predict(assets, image);
        setPrediction(result);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The image could not be processed");
      } finally {
        setBusy(false);
      }
    },
    [assets],
  );

  useEffect(() => {
    if (!assets) return;
    const queued = pendingFile.current;
    if (!queued || !prepared || prediction) return;
    pendingFile.current = null;
    setBusy(true);
    predict(assets, prepared)
      .then(setPrediction)
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : "The model could not run"),
      )
      .finally(() => setBusy(false));
  }, [assets, prepared, prediction]);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const image = Array.from(event.clipboardData?.files ?? []).find((item) =>
        item.type.startsWith("image/"),
      );
      if (image) void processFile(image);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [processFile]);

  const handleExample = async (example: ExampleImage) => {
    try {
      setBusy(true);
      const response = await fetch(`${BASE}examples/${example.file}`);
      if (!response.ok) throw new Error("Example image could not be loaded");
      const blob = await response.blob();
      const nextFile = new File([blob], example.file, { type: blob.type || "image/jpeg" });
      await processFile(nextFile);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The example could not be loaded");
      setBusy(false);
    }
  };

  const reset = () => {
    setFile(null);
    setPrepared(null);
    setPrediction(null);
    setError(null);
    pendingFile.current = null;
  };

  const classes = assets?.fc.class_names ?? assets?.card.classes ?? DEFAULT_CLASSES;

  return (
    <div className="site-shell">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Avalanche Detector home">
          <span className="brand-mark">
            <MountainIcon />
          </span>
          <span>
            <strong>Avalanche Detector</strong>
            <small>computer vision · UIBK</small>
          </span>
        </a>
        <nav className="site-nav" aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#model">Model card</a>
          <a
            className="nav-icon"
            href={REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub repository"
          >
            <GitHubIcon />
          </a>
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <SparkIcon /> Computer vision for mountain photography
            </p>
            <h1>
              Read the mountain
              <span>before you read the report.</span>
            </h1>
            <p className="hero-lede">
              A ResNet-50 classifier estimates whether an avalanche is visible, which release type
              it resembles, and which parts of the photograph influenced the decision. Everything
              runs in your browser.
            </p>
            <div className="hero-badges">
              <span>
                <ShieldIcon /> Images never leave this device
              </span>
              <span className="status-dot">
                <i className={assets ? "is-ready" : modelError ? "is-error" : ""} />
                {assets ? "Model ready" : modelError ? "Model unavailable" : "Loading model"}
              </span>
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="hero-image">
              <img src={`${BASE}examples/slab.jpg`} alt="" />
              <span className="scan-line" />
              <span className="scan-label">held-out example · slab</span>
            </div>
            <div className="hero-orbit orbit-one" />
            <div className="hero-orbit orbit-two" />
          </div>
        </section>

        <section className="method-strip" id="how" aria-label="How it works">
          <div>
            <span className="step-number">01</span>
            <h2>Upload</h2>
            <p>A field photograph, a phone snapshot or one of the held-out examples.</p>
          </div>
          <div>
            <span className="step-number">02</span>
            <h2>Classify</h2>
            <p>ResNet-50 runs locally through ONNX Runtime Web; nothing is uploaded.</p>
          </div>
          <div>
            <span className="step-number">03</span>
            <h2>Inspect</h2>
            <p>Check the four probabilities and the CAM heatmap before trusting the verdict.</p>
          </div>
        </section>

        {modelError ? (
          <div className="notice notice-error" role="alert">
            <strong>The model could not be loaded.</strong> {modelError}. Reload the page or check
            that the ONNX artifacts are present.
          </div>
        ) : null}
        {error ? (
          <div className="notice" role="alert">
            {error}
          </div>
        ) : null}

        <div className="workspace">
          <UploadPanel
            examples={examples}
            previewUrl={prepared?.previewUrl ?? null}
            fileName={file?.name ?? null}
            busy={busy}
            modelReady={Boolean(assets)}
            modelProgress={modelProgress}
            onFile={(nextFile) => void processFile(nextFile)}
            onExample={(example) => void handleExample(example)}
          />
          <ResultPanel
            prediction={prediction}
            prepared={prepared}
            classes={classes}
            onReset={reset}
          />
        </div>

        {assets ? <ModelDetails card={assets.card} /> : null}

        <section className="science-note" aria-labelledby="science-title">
          <div className="science-mark">
            <MountainIcon />
          </div>
          <div>
            <p className="eyebrow">A note on scope</p>
            <h2 id="science-title">A classifier is not a forecast.</h2>
            <p>
              The model labels the visible content of one photograph. It was trained on images from
              the Alps and its accuracy is limited; it has not been validated in the Andes. Snowpack,
              slope angle, wind loading and recent weather remain outside its input. Always consult
              the official avalanche bulletin and trained professionals before entering avalanche
              terrain.
            </p>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div>
          <span className="footer-mark">
            <MountainIcon />
          </span>
          <p>
            Built from a ResNet-50 fine-tuning lab. Dataset:{" "}
            <a href="https://doi.org/10.48323/h07f4-qzd17" target="_blank" rel="noreferrer">
              UIBK Avalanche Dataset
            </a>{" "}
            (Apache-2.0). Code: MIT.
          </p>
        </div>
        <p className="footer-note">Academic project · not for operational use.</p>
      </footer>
    </div>
  );
}
