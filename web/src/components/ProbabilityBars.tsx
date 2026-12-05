import { formatPercent, type Locale } from "../lib/i18n";

interface ProbabilityBarsProps {
  classes: string[];
  probabilities: number[];
  activeIndex: number;
  ariaLabel: string;
  locale: Locale;
}

const COLORS = ["#64748b", "#2563eb", "#d97706", "#dc2626"];

export function ProbabilityBars({
  classes,
  probabilities,
  activeIndex,
  ariaLabel,
  locale,
}: ProbabilityBarsProps) {
  const rows = classes
    .map((name, index) => ({ name, index, value: probabilities[index] ?? 0 }))
    .sort((left, right) => right.value - left.value);

  return (
    <div className="probability-list" role="list" aria-label={ariaLabel}>
      {rows.map(({ name, index, value }) => {
        const percentage = value * 100;
        return (
          <div
            className={`probability-row ${index === activeIndex ? "is-active" : ""}`}
            key={name}
            role="listitem"
          >
            <div className="probability-label">
              <span className="class-dot" style={{ background: COLORS[index] }} />
              <span>{name}</span>
              <span className="probability-value">{formatPercent(value, locale)}</span>
            </div>
            <div className="probability-track">
              <span
                style={{
                  width: `${Math.max(percentage, 0.8)}%`,
                  background: COLORS[index],
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
