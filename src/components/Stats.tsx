import { t as tr, tx, getLocale, formatNumber } from "../lib/language";
import { useState } from "react";
import { Temporal } from "@js-temporal/polyfill";
import {
  ArrowUpRight,
  Flame,
  Star,
  Sparkles,
  Download,
  Trophy,
  Sunrise,
  Ghost,
  Check,
} from "lucide-react";
import { Stool, Avatar } from "./Art";
import {
  statsFor,
  weekCounts,
  yearEntries,
  localDate,
  TYPES,
  type Entry,
  type Page,
} from "../lib/model";
import type { AppData } from "../lib/useData";

export function StatStrip({
  entries,
  zone,
  compact = false,
}: {
  entries: Entry[];
  zone: string;
  compact?: boolean;
}) {
  const stats = statsFor(entries, zone);
  return (
    <div className={`stat-strip ${compact ? "compact-stat-strip" : ""}`}>
      {[
        {
          icon: Stool,
          label: tr("Total dumps"),
          value: formatNumber(stats.total),
          extra: tr("Every one counts."),
        },
        {
          icon: Flame,
          label: tr("Current streak"),
          value: `${stats.streak}`,
          extra:
            stats.streak === 1
              ? tr("day of showing up")
              : tr("days of showing up"),
        },
        {
          icon: Star,
          label: tr("Average rating"),
          value: formatNumber(stats.average, 1),
          extra: tr("out of 5 happy stars"),
        },
        {
          icon: Sparkles,
          label: tr("Perfect poops"),
          value: formatNumber(stats.perfect),
          extra: tr("The clean getaway."),
        },
      ].map((s, i) => (
        <div className="summary-stat" key={s.label}>
          {!compact && (
            <span className={`summary-stat-icon color-${i}`}>
              {i === 0 ? (
                <Stool type={4} />
              ) : (
                <span>
                  {i === 1 ? (
                    <Flame size={19} />
                  ) : i === 2 ? (
                    <Star size={19} />
                  ) : (
                    <Sparkles size={19} />
                  )}
                </span>
              )}
            </span>
          )}
          <div>
            <span className="summary-stat-label">{s.label}</span>
            <div className="summary-stat-value">
              {s.value}
              {i === 1 && (
                <small>{stats.streak === 1 ? tr("day") : tr("days")}</small>
              )}
              {i === 2 && <Star size={15} />}
            </div>
            {!compact && <span className="summary-stat-extra">{s.extra}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}
export function WeeklyCard({
  entries,
  zone,
  weekStart,
}: {
  entries: Entry[];
  zone: string;
  weekStart?: string;
}) {
  const counts = weekCounts(entries, zone, weekStart);
  const today = Temporal.Now.plainDateISO(zone).toString();
  const total = counts.reduce((sum, c) => sum + c.count, 0);
  const max = Math.max(3, ...counts.map((c) => c.count));
  return (
    <section className="aside-card weekly-card">
      <div className="aside-heading">
        <h3>{tr("Your week, in relief")}</h3>
        <span className="tiny-label">
          {tr(weekStart ? "SELECTED WEEK" : "LAST 7 DAYS")}
        </span>
      </div>
      <div className="weekly-total">
        {total}
        <span>
          {tr(
            weekStart
              ? total === 1
                ? "dump logged."
                : "dumps logged."
              : total === 1
                ? "dump this week"
                : "dumps this week",
          )}
        </span>
        <span className="small-stool">
          <Stool type={4} />
        </span>
      </div>
      <div
        className="week-chart"
        role="img"
        aria-label={counts
          .map((c) => tx("{0}: {1} dumps", [c.date, c.count]))
          .join(", ")}
      >
        {counts.map((day) => (
          <div
            className={`week-column ${day.date === today ? "today" : ""}`}
            key={day.date}
          >
            <span className="week-count">{day.count}</span>
            <div className="week-track">
              <div
                style={{
                  height: `${Math.max(day.count ? 10 : 3, (day.count / max) * 100)}%`,
                }}
              />
            </div>
            <span className="week-day">{day.label}</span>
          </div>
        ))}
      </div>
      <div className="weekly-caption">
        <span className="status-dot" />
        {tr("A little consistency goes a long way.")}
      </div>
    </section>
  );
}
export function WrappedTeaser({ navigate }: { navigate: (p: Page) => void }) {
  return (
    <button className="wrapped-teaser" onClick={() => navigate("wrapped")}>
      <span className="eyebrow">{tr("A YEAR WORTH REMEMBERING")}</span>
      <h3>
        {tr("Your year.")}
        <br />
        {tr("Unfiltered.")}
      </h3>
      <p>
        {tr("Big moments. Little movements.")}
        <br />
        {tr("Your annual dump, wrapped.")}
      </p>
      <span className="wrapped-teaser-bottom">
        {tr("Get a little sneak peek")}
        <ArrowUpRight size={17} />
      </span>
      <span className="wrapped-doodle">✳</span>
    </button>
  );
}
