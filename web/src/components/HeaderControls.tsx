import type { Copy, Locale, Theme } from "../lib/i18n";
import { MoonIcon, SunIcon } from "./Icons";

interface HeaderControlsProps {
  copy: Copy;
  locale: Locale;
  theme: Theme;
  fontScale: number;
  onLocale: (locale: Locale) => void;
  onTheme: () => void;
  onFontScale: (scale: number) => void;
}

export function HeaderControls({
  copy,
  locale,
  theme,
  fontScale,
  onLocale,
  onTheme,
  onFontScale,
}: HeaderControlsProps) {
  const themeLabel = theme === "dark" ? copy.a11y.switchToLight : copy.a11y.switchToDark;
  return (
    <div className="preferences" role="group" aria-label={copy.a11y.preferences}>
      <div className="lang-switch" role="group" aria-label={copy.a11y.language}>
        <button
          type="button"
          className={locale === "en" ? "is-active" : ""}
          onClick={() => onLocale("en")}
          aria-pressed={locale === "en"}
          title="English"
        >
          EN
        </button>
        <button
          type="button"
          className={locale === "es" ? "is-active" : ""}
          onClick={() => onLocale("es")}
          aria-pressed={locale === "es"}
          title="Español"
        >
          ES
        </button>
      </div>

      <div className="font-switch" role="group" aria-label={copy.a11y.fontSize}>
        <button
          type="button"
          onClick={() => onFontScale(Math.max(85, fontScale - 5))}
          disabled={fontScale <= 85}
          aria-label={copy.a11y.decreaseFont}
          title={copy.a11y.decreaseFont}
        >
          A−
        </button>
        <button
          type="button"
          onClick={() => onFontScale(Math.min(125, fontScale + 5))}
          disabled={fontScale >= 125}
          aria-label={copy.a11y.increaseFont}
          title={copy.a11y.increaseFont}
        >
          A+
        </button>
      </div>

      <button
        type="button"
        className="theme-toggle"
        onClick={onTheme}
        aria-label={themeLabel}
        title={themeLabel}
      >
        {theme === "dark" ? <SunIcon /> : <MoonIcon />}
      </button>
    </div>
  );
}
