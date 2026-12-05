import type { Copy } from "../lib/i18n";
import { WORLD_MAP_PATH } from "./worldMapPath";

const ZONES = [
  { key: "alps", lat: 46, lon: 10 },
  { key: "himalaya", lat: 28, lon: 86 },
  { key: "blanca", lat: -9.1, lon: -77.5 },
  { key: "rockies", lat: 46, lon: -110 },
  { key: "alaska", lat: 62, lon: -150 },
  { key: "caucasus", lat: 43, lon: 43 },
  { key: "japan", lat: 37, lon: 138 },
  { key: "andes", lat: -33, lon: -70 },
  { key: "norway", lat: 62, lon: 8 },
  { key: "pyrenees", lat: 42.7, lon: 0 },
  { key: "tianshan", lat: 42, lon: 80 },
] as const;

function project(lat: number, lon: number): { x: number; y: number } {
  return {
    x: ((lon + 180) / 360) * 1000,
    y: ((90 - lat) / 180) * 500,
  };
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
                  <circle className="zone-ring" cx={x} cy={y} r={11} />
                  <circle className="zone-dot" cx={x} cy={y} r={5}>
                    <title>{copy.zones.items[zone.key]}</title>
                  </circle>
                </g>
              );
            })}
          </svg>
        </div>

        <ul className="zone-list" aria-label={copy.zones.title}>
          {ZONES.map((zone) => (
            <li key={zone.key}>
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
