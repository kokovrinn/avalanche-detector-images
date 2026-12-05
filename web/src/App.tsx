import { useCallback, useEffect, useRef, useState } from "react";

import { GitHubLink } from "./components/GitHubLink";
import { HeaderControls } from "./components/HeaderControls";
import { MountainIcon, ShieldIcon, SparkIcon } from "./components/Icons";
import { ModelDetails } from "./components/ModelDetails";
import { ResultPanel } from "./components/ResultPanel";
import { UploadPanel } from "./components/UploadPanel";
import { ZonesPanel } from "./components/ZonesPanel";
import {
  copies,
  preferredFontScale,
  preferredLocale,
  preferredTheme,
  STORAGE_KEYS,
  type Locale,
  type Theme,
} from "./lib/i18n";
import { BASE, loadModelAssets, predict, reclassify, type LoadProgress } from "./lib/model";
import { prepareImage, type PreparedImage } from "./lib/preprocess";
import type { ExampleImage, ModelAssets, Prediction } from "./lib/types";

const MAX_BYTES = 12 * 1024 * 1024;
const REPOSITORY_URL =
  import.meta.env.VITE_REPO_URL ?? "https://github.com/kokovrinn/avalanche-detector-images";
const REPOSITORY_SLUG = REPOSITORY_URL.replace(/^https?:\/\/github\.com\//, "").replace(/\.git$/, "");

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
  const [scrolled, setScrolled] = useState(false);
  const [threshold, setThreshold] = useState(0.5);
  const [locale, setLocale] = useState<Locale>(preferredLocale);
  const [theme, setTheme] = useState<Theme>(preferredTheme);
  const [fontScale, setFontScale] = useState(preferredFontScale);
  const pendingFile = useRef<File | null>(null);
  const copy = copies[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = copy.meta.title;
    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute("content", copy.meta.description);
    try {
      localStorage.setItem(STORAGE_KEYS.locale, locale);
    } catch {
      /* localStorage can be unavailable */
    }
  }, [locale, copy]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    themeColor?.setAttribute("content", theme === "dark" ? "#060c17" : "#f5f8fc");
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      /* localStorage can be unavailable */
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${fontScale}%`;
    try {
      localStorage.setItem(STORAGE_KEYS.fontScale, String(fontScale));
    } catch {
      /* localStorage can be unavailable */
    }
  }, [fontScale]);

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
          setModelError(cause instanceof Error ? cause.message : copy.errors.modelRun);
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
    // The model is loaded once; copy errors are handled by the render fallback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const processFile = useCallback(
    async (nextFile: File) => {
      if (!nextFile.type.startsWith("image/")) {
        setError(copy.errors.imageType);
        return;
      }
      if (nextFile.size > MAX_BYTES) {
        setError(copy.errors.imageSize);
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
        const result = await predict(assets, image, threshold);
        setPrediction(result);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : copy.errors.imageProcess);
      } finally {
        setBusy(false);
      }
    },
    [assets, copy, threshold],
  );

  useEffect(() => {
    if (!assets) return;
    const queued = pendingFile.current;
    if (!queued || !prepared || prediction) return;
    pendingFile.current = null;
    setBusy(true);
    predict(assets, prepared, threshold)
      .then(setPrediction)
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : copy.errors.modelRun),
      )
      .finally(() => setBusy(false));
  }, [assets, prepared, prediction, copy, threshold]);

  useEffect(() => {
    if (!assets || !prediction) return;
    setPrediction((current) =>
      current ? reclassify(current, assets, threshold) : current,
    );
  }, [assets, threshold]);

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
      if (!response.ok) throw new Error(copy.errors.example);
      const blob = await response.blob();
      const nextFile = new File([blob], example.file, { type: blob.type || "image/jpeg" });
      await processFile(nextFile);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : copy.errors.example);
    } finally {
      setBusy(false);
    }
  };

  const clearPhoto = useCallback(() => {
    setFile(null);
    setPrepared(null);
    setPrediction(null);
    setError(null);
    pendingFile.current = null;
  }, []);

  const newPhoto = useCallback(() => {
    clearPhoto();
    // Only the explicit "New photo" action moves the viewport. The X/Remove
    // controls must leave the page exactly where the user is.
    requestAnimationFrame(() => {
      document.getElementById("upload-title")?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [clearPhoto]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && (prepared || prediction)) clearPhoto();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [prepared, prediction, clearPhoto]);

  return (
    <div className="site-shell">
      <header className={`site-header ${scrolled ? "is-stuck" : ""}`}>
        <a className="brand" href="#top" aria-label={copy.a11y.home}>
          <img
            className="brand-favicon"
            src={`${BASE}favicon.svg`}
            alt=""
            width={42}
            height={42}
          />
          <span>
            <strong>Avalanche Detector</strong>
            <small>{copy.brandTagline}</small>
          </span>
        </a>
        <div className="header-right">
          <nav className="site-nav" aria-label={copy.nav.sections}>
            <a href="#how">{copy.nav.how}</a>
            <a href="#model">{copy.nav.model}</a>
            <a href="#zones">{copy.nav.zones}</a>
          </nav>
          <GitHubLink repository={REPOSITORY_SLUG} copy={copy} locale={locale} />
          <HeaderControls
            copy={copy}
            locale={locale}
            theme={theme}
            fontScale={fontScale}
            onLocale={setLocale}
            onTheme={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
            onFontScale={setFontScale}
          />
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <SparkIcon /> {copy.hero.eyebrow}
            </p>
            <h1>
              {copy.hero.title}
              <span>{copy.hero.titleAccent}</span>
            </h1>
            <p className="hero-lede">{copy.hero.lede}</p>
            <div className="hero-badges">
              <span>
                <ShieldIcon /> {copy.hero.privacy}
              </span>
              <span className="status-dot">
                <i className={assets ? "is-ready" : modelError ? "is-error" : ""} />
                {assets
                  ? copy.hero.statusReady
                  : modelError
                    ? copy.hero.statusError
                    : copy.hero.statusLoading}
              </span>
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="hero-image">
              <img src={`${BASE}examples/slab.jpg`} alt="" />
              <span className="scan-grid" />
              <span className="scan-line" />
              <span className="scan-corners" />
              <span className="scan-label">{copy.hero.sample}</span>
            </div>
            <div className="hero-orbit orbit-one" />
            <div className="hero-orbit orbit-two" />
          </div>
        </section>

        <section className="method-strip" id="how" aria-label={copy.nav.how}>
          {copy.method.steps.map((step, index) => (
            <div key={step.title}>
              <span className="step-number">{String(index + 1).padStart(2, "0")}</span>
              <h2>{step.title}</h2>
              <p>{step.body}</p>
            </div>
          ))}
        </section>

        {modelError ? (
          <div className="notice notice-error" role="alert">
            <strong>{copy.errors.modelTitle}</strong> {modelError}. {copy.errors.modelBody}
          </div>
        ) : null}
        {error ? (
          <div className="notice" role="alert">
            {error}
          </div>
        ) : null}

        <div className="workspace">
          <UploadPanel
            copy={copy}
            examples={examples}
            previewUrl={prepared?.previewUrl ?? null}
            fileName={file?.name ?? null}
            busy={busy}
            modelReady={Boolean(assets)}
            modelProgress={modelProgress}
            onFile={(nextFile) => void processFile(nextFile)}
            onExample={(example) => void handleExample(example)}
            onClear={clearPhoto}
          />
          <ResultPanel
            prediction={prediction}
            prepared={prepared}
            copy={copy}
            locale={locale}
            threshold={threshold}
            fileName={file?.name ?? null}
            onThresholdChange={setThreshold}
            onReset={newPhoto}
          />
        </div>

        {assets ? <ModelDetails card={assets.card} copy={copy} locale={locale} /> : null}

        <ZonesPanel copy={copy} />

        <section className="science-note" aria-labelledby="science-title">
          <div className="science-mark">
            <MountainIcon />
          </div>
          <div>
            <p className="eyebrow">{copy.science.eyebrow}</p>
            <h2 id="science-title">{copy.science.title}</h2>
            <p>{copy.science.body}</p>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div>
          <span className="footer-mark">
            <MountainIcon />
          </span>
          <div className="footer-copy">
            <p>
              {copy.footer.built}{" "}
              <a href="https://doi.org/10.48323/h07f4-qzd17" target="_blank" rel="noreferrer">
                UIBK Avalanche Dataset
              </a>{" "}
              (Apache-2.0). {copy.footer.code}{" "}
              <a href={REPOSITORY_URL} target="_blank" rel="noreferrer">
                {copy.footer.github}
              </a>
              .
            </p>
            <p className="footer-credit">{copy.footer.credit}</p>
          </div>
        </div>
        <p className="footer-note">{copy.footer.note}</p>
      </footer>
    </div>
  );
}
