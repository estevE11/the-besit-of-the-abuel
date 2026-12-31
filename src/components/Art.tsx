import { t as tr, tx, getLocale, formatNumber } from "../lib/language";
import { APP_NAME } from "../lib/brand";
export function Stool({
  type,
  className = "",
}: {
  type: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 100 60"
      fill="none"
      className={`stool ${className}`}
      aria-hidden="true"
    >
      <g
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {type === 1 && (
          <>
            {[
              [24, 24, 7, 9],
              [45, 16, 6, 8],
              [66, 25, 7, 8],
              [38, 41, 7, 8],
              [63, 44, 6, 7],
              [79, 40, 5, 6],
            ].map(([cx, cy, rx, ry], i) => (
              <ellipse
                key={i}
                cx={cx}
                cy={cy}
                rx={rx}
                ry={ry}
                transform={`rotate(${i % 2 ? 20 : -18} ${cx} ${cy})`}
              />
            ))}
          </>
        )}
        {type === 2 && (
          <>
            <path d="M19 30c-7-10 5-19 13-13 1-10 15-11 20-3 9-7 19-1 18 7 12-1 17 10 8 17 0 10-13 14-20 8-7 8-19 5-21-2-12 5-21-3-18-14Z" />
            <path
              className="stool-line"
              d="M33 18c-6 7-5 12 0 14m17-16c-7 6-7 14 0 17m19-8c-5 4-7 10-3 16M38 40c7-5 13-4 18 1"
            />
          </>
        )}
        {type === 3 && (
          <>
            <path d="M15 37c-6-10 1-19 11-19 11-7 21-4 28-6 13-5 26 1 31 9 10 14-4 23-19 23-15 5-27 4-36 4-8 0-13-3-15-11Z" />
            <path
              className="stool-line"
              d="m31 20 5 8-4 8 7 8m16-29-4 8 7 6-4 10m18-22-5 8 6 8"
            />
          </>
        )}
        {type === 4 && (
          <>
            <path d="M15 18c4-5 12-3 21 3 12 8 26 12 40 8 15-4 18 4 9 12-15 12-37 8-52-1-12-7-21-15-18-22Z" />
            <path className="stool-line" d="M23 22c11 7 18 13 32 15" />
          </>
        )}
        {type === 5 && (
          <>
            <path d="M17 29c-4-8 1-15 10-14 3-5 11-4 13 1 4 8-3 17-11 20-6 3-13-1-12-7Zm35-7c-5-7 0-14 8-12 5-4 15 3 11 11-1 6-13 8-19 1Zm0 20c-5-9 5-14 12-11 7-4 15 0 15 7 2 7-5 13-12 10-7 5-14 2-15-6Z" />
          </>
        )}
        {type === 6 && (
          <path d="m15 31 7-6-1-7 10 1 6-9 7 7 10-5 3 8 12-4 4 10 13 3-8 9 6 8-14 1-8 7-8-7-11 5-7-7-11 4 1-9-11-2 7-6Z" />
        )}
        {type === 7 && (
          <>
            <path d="M12 38c0-6 12-8 14-12 3-5 0-9 11-10 12-1 14 6 23 5 12-3 23 2 19 9-2 4 10 3 11 9 1 8-16 8-23 10-9 5-14-1-22 0-11 3-15-4-22-3-7 0-11-3-11-8Z" />
            <ellipse cx="20" cy="14" rx="4" ry="2" />
            <ellipse cx="80" cy="53" rx="4" ry="2" />
            <path
              className="stool-line"
              d="M32 29c7-4 13 1 20-1m6 11c6 3 10-2 16-1"
            />
          </>
        )}
      </g>
    </svg>
  );
}
export function ToiletArt() {
  return (
    <svg
      className="toilet-art"
      viewBox="0 0 240 200"
      fill="none"
      aria-hidden="true"
    >
      <g
        stroke="#344e3e"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          fill="#fffdf5"
          d="m151 71 9-39c1-5 5-8 10-7l29 6c5 1 7 5 6 10l-9 40-45-10Z"
        />
        <path d="m162 34 31 6m-20 10 6 1" />
        <path
          fill="#fffdf5"
          d="M93 89c13-23 39-27 71-20 32 8 48 27 38 43-12 18-34 25-63 17-29-8-57-23-46-40Z"
        />
        <ellipse
          cx="147"
          cy="93"
          rx="48"
          ry="20"
          transform="rotate(15 147 93)"
          fill="#d5e0b5"
        />
        <ellipse
          cx="147"
          cy="94"
          rx="34"
          ry="11"
          transform="rotate(15 147 94)"
          fill="#f4f4e3"
        />
        <path
          fill="#fffdf5"
          d="M103 106c-2 22 17 36 42 39l-3 21 36 9 14-24-11-30c-25 16-55 1-78-15Z"
        />
        <path d="m143 166 32 8m-60-41c4 9 13 13 24 15" />
        <path d="m71 57-7-11m24 3-1-14m-32 43-13-4m153 63 13 3m-6 18 9 7" />
        <path
          fill="#d7dfae"
          d="m58 120 4 8 9 1-7 6 1 9-8-4-8 4 2-9-6-7 9-1 4-7Z"
        />
        <path d="m111 31 3 7 8 1-6 5 1 8-7-4-7 3 2-7-5-6 8-1 3-6Z" />
      </g>
      <path
        d="M37 169c17-7 38-7 57-2m111 17 17-2"
        stroke="#344e3e"
        strokeWidth="2"
        strokeLinecap="round"
        opacity=".4"
      />
    </svg>
  );
}
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className={`brand ${small ? "small" : ""}`}>
      <span className="brand-icon">
        <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M9 12c-3-6 7-4 7-10 7 3 4 8 7 10 7 3 7 8 2 9 6 4 2 9-5 9H11C2 30 0 24 6 21c-6-3-3-7 3-9Z"
            fill="currentColor"
          />
          <path
            d="M11 18h.01M21 18h.01"
            stroke="#fbf8e9"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M13 23c2 2 4 2 6 0"
            stroke="#fbf8e9"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {!small && <span className="brand-name">{APP_NAME}</span>}
    </span>
  );
}
export function Avatar({
  name,
  color = "sage",
  size = "",
}: {
  name: string;
  color?: string;
  size?: string;
}) {
  return (
    <span className={`avatar ${color} ${size}`} aria-hidden="true">
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0])
        .join("")}
    </span>
  );
}
