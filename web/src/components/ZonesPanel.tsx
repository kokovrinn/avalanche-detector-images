import type { Copy } from "../lib/i18n";
import { WORLD_MAP_PATH } from "./worldMapPath";

const ZONES = [
  { key: "alps", lat: 46, lon: 10, activity: "veryHigh", size: 5 },
  { key: "himalaya", lat: 28, lon: 86, activity: "veryHigh", size: 5 },
  { key: "blanca", lat: -9.1, lon: -77.5, activity: "high", size: 4 },
  { key: "rockies", lat: 46, lon: -110, activity: "high", size: 4 },
  { key: "alaska", lat: 62, lon: -150, activity: "high", size: 4 },
  { key: "caucasus", lat: 43, lon: 43, activity: "high", size: 4 },
  { key: "japan", lat: 37, lon: 138, activity: "high", size: 4 },
  { key: "andes", lat: -33, lon: -70, activity: "high", size: 4 },
  { key: "norway", lat: 62, lon: 8, activity: "moderate", size: 3 },
  { key: "pyrenees", lat: 42.7, lon: 0, activity: "moderate", size: 3 },
  { key: "tianshan", lat: 42, lon: 80, activity: "moderate", size: 3 },
] as const;

type Zone = (typeof ZONES)[number];
type Activity = Zone["activity"];

function project(lat: number, lon: number): { x: number; y: number } {
  return {
    x: ((lon + 180) / 360) * 1000,
    y: ((90 - lat) / 180) * 500,
  };
}

function activityLabel(copy: Copy, activity: Activity): string {
  return copy.zones.activities[activity];
}

interface ZonesPanelProps {
  copy: Copy;
}

export function ZonesPanel({ copy }: ZonesPanelProps) {
  return (
    <section className="panel zones-panel" id="zones" aria-labelledby="zones-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">{copy.zones.eyebrow}</p>
          <h2 id="zones-title">{copy.zones.title}</h2>
        </div>
      </div>

      <p className="zones-subtitle">{copy.zones.subtitle}</p>

      <div className="zones-layout">
        <div className="zones-map">
          <svg viewBox="0 0 1000 500" role="img" aria-label={copy.zones.mapAria}>
            <path className="world-land" d={WORLD_MAP_PATH} />
            {ZONES.map((zone) => {
              const { x, y } = project(zone.lat, zone.lon);
              return (
                <g key={zone.key}>
                  <circle
                    className={`zone-ring zone-${zone.activity}`}
                    cx={x}
                    cy={y}
                    r={zone.size * 2.8}
                  />
                  <circle
                    className={`zone-dot zone-${zone.activity}`}
                    cx={x}
                    cy={y}
                    r={zone.size}
                  >
                    <title>{`${copy.zones.items[zone.key]} · ${activityLabel(copy, zone.activity)}`}</title>
                  </circle>
                </g>
              );
            })}
          </svg>
        </div>

        <ul className="zone-list" aria-label={copy.zones.title}>
          {ZONES.map((zone) => (
            <li key={zone.key}>
              <span className={`zone-badge zone-${zone.activity}`}>
                {activityLabel(copy, zone.activity)}
              </span>
              <span>{copy.zones.items[zone.key]}</span>
              <small>
                {Math.abs(zone.lat).toFixed(1)}°{zone.lat >= 0 ? "N" : "S"} ·{" "}
                {Math.abs(zone.lon).toFixed(1)}°{zone.lon >= 0 ? "E" : "W"}
              </small>
            </li>
          ))}
        </ul>
      </div>

      <p className="micro-copy">{copy.zones.note}</p>
    </section>
  );
}
