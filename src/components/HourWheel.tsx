import { useState } from "react";
import { t as tr, tx, formatNumber } from "../lib/language";
import "./HourWheel.css";

const inner = 58;
const outer = 166;
function point(radius: number, degrees: number) {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return [180 + radius * Math.cos(radians), 180 + radius * Math.sin(radians)];
}
function sector(hour: number, radius: number) {
  const start = hour * 15 + 0.9;
  const end = (hour + 1) * 15 - 0.9;
  const a = point(inner, start),
    b = point(radius, start);
  const c = point(radius, end),
    d = point(inner, end);
  return `M${a} L${b} A${radius},${radius} 0 0 1 ${c} L${d} A${inner},${inner} 0 0 0 ${a} Z`;
}
const hourLabel = (hour: number) => `${String(hour % 24).padStart(2, "0")}:00`;

export default function HourWheel({
  counts,
  zone,
}: {
  counts: number[];
  zone: string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(0, ...counts);
  const total = counts.reduce((sum, count) => sum + count, 0);
  const active = selected ?? (max ? counts.indexOf(max) : 0);
  const range = (hour: number) => `${hourLabel(hour)}–${hourLabel(hour + 1)}`;
  return (
    <section
      className="content-card hour-wheel-card"
      aria-label={tr("Shits by hour")}
    >
      <div className="aside-heading">
        <h3>{tr("Shits by hour")}</h3>
        <span className="pill">24 h</span>
      </div>
      <p className="hour-wheel-zone">{zone.replaceAll("_", " ")}</p>
      <div className="hour-wheel-layout">
        <svg
          viewBox="0 0 360 360"
          className="hour-wheel"
          role="group"
          aria-label={tr("24-hour activity wheel")}
        >
          {counts.map((count, hour) => (
            <g
              key={hour}
              role="button"
              tabIndex={0}
              className="hour-wheel-hour"
              aria-label={tx("{0}: {1} shits", [
                range(hour),
                formatNumber(count),
              ])}
              aria-pressed={active === hour}
              data-hour={hour}
              data-count={count}
              onClick={() => setSelected(hour)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelected(hour);
                }
              }}
            >
              <title>
                {tx("{0}: {1} shits", [range(hour), formatNumber(count)])}
              </title>
              <path className="hour-wheel-track" d={sector(hour, outer)} />
              {count > 0 && (
                <path
                  className="hour-wheel-bar"
                  d={sector(hour, inner + ((outer - inner) * count) / max)}
                />
              )}
            </g>
          ))}
          <g className="hour-wheel-dial" aria-hidden="true">
            {Array.from({ length: 24 }, (_, hour) => (
              <line
                key={hour}
                x1={point(50, hour * 15)[0]}
                y1={point(50, hour * 15)[1]}
                x2={point(55, hour * 15)[0]}
                y2={point(55, hour * 15)[1]}
              />
            ))}
            {[0, 6, 12, 18].map((hour) => (
              <text
                key={hour}
                x={point(34, hour * 15)[0]}
                y={point(34, hour * 15)[1]}
              >
                {hour}
              </text>
            ))}
            <text x="180" y="180" className="hour-wheel-center">
              24 h
            </text>
          </g>
        </svg>
        <div
          className="hour-wheel-summary"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="hour-wheel-range">{range(active)}</span>
          <strong>{formatNumber(counts[active])}</strong>
          <span>
            {tr(
              counts[active] === 1 ? "shit in this hour" : "shits in this hour",
            )}
          </span>
          <p>
            {total
              ? tx("{0} shits in this selection", [formatNumber(total)])
              : tr("No shits in this selection yet.")}
          </p>
          <p className="hour-wheel-help">
            {tr("Tap an hour to see its count. Longer bars mean more shits.")}
          </p>
        </div>
      </div>
    </section>
  );
}
