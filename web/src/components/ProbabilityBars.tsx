interface ProbabilityBarsProps {
  classes: string[];
  probabilities: number[];
  activeIndex: number;
}

const COLORS = ["#64748b", "#2563eb", "#d97706", "#dc2626"];

export function ProbabilityBars({ classes, probabilities, activeIndex }: ProbabilityBarsProps) {
  return (
    <div className="probability-list" role="list" aria-label="Class probabilities">
      {classes.map((name, index) => {
        const value = probabilities[index] ?? 0;
        const percentage = Math.round(value * 1000) / 10;
        return (
          <div
            className={`probability-row ${index === activeIndex ? "is-active" : ""}`}
            key={name}
            role="listitem"
          >
            <div className="probability-label">
              <span className="class-dot" style={{ background: COLORS[index] }} />
              <span>{name}</span>
              <span className="probability-value">{percentage.toFixed(1)}%</span>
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
