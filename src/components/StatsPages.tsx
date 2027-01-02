import { useMemo } from "react";
import { PinMap } from "./PinMap";
import { placesFor } from "../lib/mapPlaces";
import { APP_NAME } from "../lib/brand";
import { t as tr, tx, getLocale, formatNumber } from "../lib/language";
import { useState } from "react";
import { Temporal } from "@js-temporal/polyfill";
import {
  Star,
  Sparkles,
  Download,
  Sunrise,
  Ghost,
  Check,
  CalendarRange,
  ArrowUpRight,
  Flame,
} from "lucide-react";
import { Stool, Avatar } from "./Art";
import { StatStrip, WeeklyCard } from "./Stats";
import HourWheel from "./HourWheel";
import {
  statsFor,
  yearEntries,
  localDate,
  TYPES,
  type Page,
} from "../lib/model";
import type { AppData } from "../lib/useData";
export function StatsView({
  data,
  navigate,
}: {
  data: AppData;
  navigate: (p: Page) => void;
}) {
  const [person, setPerson] = useState(data.profile.id);
  const [period, setPeriod] = useState("year");
  const p =
    [data.profile, ...data.friends].find((p) => p.id === person) ||
    data.profile;
  const all = data.entries.filter((e) => e.user_id === p.id);
  const today = Temporal.Now.plainDateISO(p.timezone);
  const filtered = useMemo(() => {
    const todayForZone = Temporal.Now.plainDateISO(p.timezone);
    return data.entries.filter(
      (e) =>
        e.user_id === p.id &&
        (period === "all" ||
          (period === "year"
            ? localDate(e.occurred_at, p.timezone).startsWith(
                String(todayForZone.year),
              )
            : localDate(e.occurred_at, p.timezone) >=
              todayForZone
                .subtract({ days: period === "week" ? 6 : 29 })
                .toString())),
    );
  }, [data.entries, p.id, p.timezone, period]);
  const places = useMemo(() => placesFor(filtered), [filtered]);
  const stats = statsFor(filtered, p.timezone);
  const heat = Array.from({ length: 91 }, (_, i) => {
    const date = today.subtract({ days: 90 - i }).toString();
    return {
      date,
      count: all.filter(
        (e) => !e.fake && localDate(e.occurred_at, p.timezone) === date,
      ).length,
    };
  });
  return (
    <div className="stats-view">
      <div className="view-title">
        <div>
          <span className="eyebrow">{tr("THE NUMBERS DON’T LIE")}</span>
          <h1>
            {tr("A regular look at things")}
            <span>.</span>
          </h1>
          <p>{tr("Little logs. Surprisingly big insights.")}</p>
        </div>
        <select
          aria-label={tr("Whose stats")}
          value={person}
          onChange={(e) => setPerson(e.target.value)}
        >
          <option value={data.profile.id}>{tr("Your stats")}</option>
          {data.friends.map((p) => (
            <option key={p.id} value={p.id}>
              {p.display_name}
              {tr("’s stats")}
            </option>
          ))}
        </select>
      </div>
      <div className="stats-period">
        <div className="segmented">
          {[
            ["week", tr("Last 7 days")],
            ["month", tr("Last 30 days")],
            ["year", String(today.year)],
            ["all", tr("All time")],
          ].map(([value, label]) => (
            <button
              key={value}
              className={period === value ? "active" : ""}
              onClick={() => setPeriod(value)}
            >
              {tr(label)}
            </button>
          ))}
        </div>
        <span>
          <Avatar name={p.display_name} color={p.avatar_color} size="tiny" />
          {p.display_name} · {p.timezone.split("/").pop()?.replaceAll("_", " ")}
        </span>
      </div>
      <StatStrip entries={filtered} zone={p.timezone} />
      <button
        type="button"
        className="stats-recaps-shortcut"
        onClick={() => navigate("recaps")}
      >
        <span className="stats-recaps-shortcut-main">
          <span className="stats-recaps-shortcut-icon">
            <CalendarRange size={20} />
          </span>
          <span>
            <strong>{tr("Weekly & monthly recaps")}</strong>
            <span className="shortcut-sub">
              {tr(
                "Compare periods, see streaks, and check the circle leaderboard.",
              )}
            </span>
          </span>
        </span>
        <span className="stats-recaps-shortcut-cta">
          {tr("Open recaps")}
          <ArrowUpRight size={15} />
        </span>
      </button>
      <section
        className="content-card locations-card"
        aria-label={tr("Where it happened")}
      >
        <div className="aside-heading">
          <h3>{tr("Where it happened")}</h3>
          <span className="pill">
            {tx("{0} mapped logs", [
              places.reduce((sum, place) => sum + place.count, 0),
            ])}
          </span>
        </div>
        <p className="muted">
          {tr(
            "Repeat visits stay together. Zoom out to merge nearby pins; tap a cluster to zoom in.",
          )}
        </p>
        {places.length ? (
          <PinMap places={places} />
        ) : (
          <div className="map-empty">
            {tr(
              "No GPS locations in this selection yet. New logs add a pin when location is allowed.",
            )}
          </div>
        )}
      </section>
      <HourWheel
        key={`${p.id}-${p.timezone}-${period}`}
        counts={stats.hours}
        zone={p.timezone}
      />
      <div className="stats-grid">
        <section className="content-card type-breakdown">
          <div className="aside-heading">
            <h3>{tr("Every shape tells a story")}</h3>
            <span className="pill">
              {stats.total}
              {tr(" logs")}
            </span>
          </div>
          <p className="muted">
            {tr(
              "Types can overlap. A mixed log counts once in each selected type.",
            )}
          </p>
          <div className="type-bars">
            {TYPES.map((t, i) => (
              <div className="type-bar-row" key={t.id}>
                <Stool type={t.id} />
                <span>
                  <strong>
                    {tr("Type ")}
                    {t.id}
                  </strong>
                  <small>{tr(t.title)}</small>
                </span>
                <div className="type-bar-track">
                  <div
                    style={{
                      width: `${stats.total ? (stats.counts[i] / stats.total) * 100 : 0}%`,
                    }}
                  />
                </div>
                <b>{stats.counts[i]}</b>
                <span className="type-percentage">
                  {stats.total
                    ? Math.round((stats.counts[i] / stats.total) * 100)
                    : 0}
                  %
                </span>
              </div>
            ))}
          </div>
        </section>
        <div className="stats-right">
          <WeeklyCard entries={all} zone={p.timezone} />
          <section className="content-card extras-card">
            <h3>{tr("The plot thickens")}</h3>
            <div>
              <span>
                <Ghost size={17} />
                {tr("False alarms")}
              </span>
              <b>{stats.fake}</b>
            </div>
            <div>
              <span>
                <Sunrise size={17} />
                {tr("Most active hour")}
              </span>
              <b>
                {stats.topHour === null
                  ? "—"
                  : `${String(stats.topHour).padStart(2, "0")}:00`}
              </b>
            </div>
            <div>
              <span>
                <Flame size={17} />
                {tr("Tryhard")}
              </span>
              <b>{stats.tryhard}</b>
            </div>
            <div>
              <span>{tr("Fragrant encounters")}</span>
              <b>{stats.smell}</b>
            </div>
            <div>
              <span>{tr("Blood noted")}</span>
              <b>{stats.blood}</b>
            </div>
          </section>
        </div>
      </div>
      <section className="content-card heatmap-card">
        <div className="aside-heading">
          <h3>{tr("Showing up is half the job.")}</h3>
          <span className="tiny-label">{tr("LAST 91 DAYS")}</span>
        </div>
        <div
          className="heatmap"
          role="img"
          aria-label={tx(
            "Daily activity for the last 91 days. {0} active days.",
            [heat.filter((d) => d.count > 0).length],
          )}
        >
          {heat.map((d) => (
            <span
              key={d.date}
              className={`heat-cell level-${Math.min(3, d.count)}`}
              title={tx("{0}: {1} dumps", [d.date, d.count])}
            />
          ))}
        </div>
        <div className="heatmap-legend">
          <span>{tr("Every little square, a moment of relief.")}</span>
          <span>
            {tr("Less ")}
            <i className="level-0" />
            <i className="level-1" />
            <i className="level-2" />
            <i className="level-3" />
            {tr(" More")}
          </span>
        </div>
      </section>
      <p className="view-footnote">
        {tr("Dates and clock hours use ")}
        {p.timezone}
        {tr(
          ". False alarms are excluded from dump totals, averages and type counts. Streak is current, across all dates in this selection.",
        )}
      </p>
    </div>
  );
}
export function Wrapped({
  data,
  notify,
}: {
  data: AppData;
  notify: (m: string) => void;
}) {
  const current = Temporal.Now.plainDateISO(data.profile.timezone).year;
  const [year, setYear] = useState(current);
  const [sharing, setSharing] = useState(false);
  const entries = data.entries.filter((e) => e.user_id === data.profile.id);
  const filtered = yearEntries(entries, year, data.profile.timezone);
  const stats = statsFor(filtered, data.profile.timezone);
  const years = [
    ...new Set([
      current,
      ...entries.map((e) =>
        Number(localDate(e.occurred_at, data.profile.timezone).slice(0, 4)),
      ),
    ]),
  ].sort((a, b) => b - a);
  const months = Array.from({ length: 12 }, (_, i) => ({
    label: new Intl.DateTimeFormat(getLocale(), {
      month: "short",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(year, i, 1))),
    count: filtered.filter(
      (e) =>
        !e.fake &&
        Number(localDate(e.occurred_at, data.profile.timezone).slice(5, 7)) ===
          i + 1,
    ).length,
  }));
  async function share() {
    setSharing(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#e7edcc";
      ctx.fillRect(0, 0, 1080, 1350);
      ctx.fillStyle = "#304d3c";
      ctx.font = "bold 34px sans-serif";
      ctx.fillText(APP_NAME, 80, 110);
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(tr("YOUR YEAR, UNFILTERED"), 80, 152);
      ctx.font = "bold 170px sans-serif";
      ctx.fillText(String(year), 75, 310);
      ctx.font = "bold 62px sans-serif";
      const headline = tx("{0}’s year in relief.", [data.profile.display_name]);
      let headlineSize = 62;
      while (ctx.measureText(headline).width > 920 && headlineSize > 24) {
        headlineSize -= 2;
        ctx.font = `bold ${headlineSize}px sans-serif`;
      }
      ctx.fillText(headline, 80, 430, 920);
      ctx.font = "bold 200px sans-serif";
      ctx.fillText(formatNumber(stats.total), 80, 700);
      ctx.font = "40px sans-serif";
      ctx.fillText(tr("dumps. Every single one, a little lighter."), 80, 770);
      ctx.font = "bold 65px sans-serif";
      ctx.fillText(`${formatNumber(stats.average, 1)}/5`, 80, 945);
      ctx.fillText(formatNumber(stats.perfect), 590, 945);
      ctx.font = "30px sans-serif";
      ctx.fillText(tr("average experience"), 80, 1000);
      ctx.fillText(tr("perfect getaways"), 590, 1000);
      ctx.fillRect(80, 1130, 920, 2);
      ctx.font = "30px sans-serif";
      ctx.fillText(
        tr("Good shit. Good company. See you next year."),
        80,
        1220,
        920,
      );
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(tr("Could not export.")))),
          "image/png",
        ),
      );
      const file = new File([blob], `${APP_NAME} - ${year}.png`, {
        type: "image/png",
      });
      if (navigator.canShare?.({ files: [file] }))
        await navigator.share({
          files: [file],
          title: tx("My {0} in relief", [year]),
        });
      else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        notify(tr("Your year is ready to share."));
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") notify((e as Error).message);
    } finally {
      setSharing(false);
    }
  }
  return (
    <div className="wrapped-view">
      <div className="view-title">
        <div>
          <span className="eyebrow">
            {tr("BIG MOMENTS. LITTLE MOVEMENTS.")}
          </span>
          <h1>
            {tr("Your year. Unfiltered")}
            <span>.</span>
          </h1>
          <p>
            {year === current
              ? tr("A work in progress. Your stats update with every log.")
              : tr("A chapter worth looking back on.")}
          </p>
        </div>
        <select
          value={year}
          aria-label={tr("Wrapped year")}
          onChange={(e) => setYear(Number(e.target.value))}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      <section className="wrapped-hero">
        <div className="wrapped-hero-top">
          <span>{APP_NAME}</span>
          <span>
            {year === current
              ? tr("THE STORY SO FAR")
              : tr("THE YEAR IN RELIEF")}
          </span>
        </div>
        <div className="wrapped-year">
          {year}
          <span>✳</span>
        </div>
        <h2>
          {data.profile.display_name},<br />
          {tr("you really gave a shit.")}
        </h2>
        <p>{tr("And we kept the receipts.")}</p>
        <div className="wrapped-big-number">
          {stats.total}
          <span>
            {tr(
              stats.total === 1
                ? "moment of sweet relief."
                : "moments of sweet relief.",
            )}
          </span>
        </div>
        <div className="wrapped-metrics">
          <div>
            <Star size={22} />
            <strong>
              {formatNumber(stats.average, 1)}
              <small>/5</small>
            </strong>
            <span>{tr("Average experience")}</span>
          </div>
          <div>
            <Sparkles size={22} />
            <strong>{stats.perfect}</strong>
            <span>{tr("Perfect getaways")}</span>
          </div>
          <div>
            <Ghost size={22} />
            <strong>{stats.fake}</strong>
            <span>{tr("False alarms")}</span>
          </div>
        </div>
        <div className="wrapped-signature">
          {tr("Some things are better out than in. ")}
          <Check size={17} />
        </div>
      </section>
      <div className="wrapped-secondary">
        <section className="content-card signature-type">
          <span className="eyebrow">{tr("YOUR SIGNATURE MOVE")}</span>
          {stats.topType ? (
            <>
              <Stool type={stats.topType} />
              <h3>
                {tr("Type ")}
                {stats.topType}. {tr(TYPES[stats.topType - 1].title)}.
              </h3>
              <p>{tr("Your most frequently selected type this year.")}</p>
            </>
          ) : (
            <>
              <Ghost size={50} />
              <h3>{tr("A story yet to be told.")}</h3>
              <p>{tr("Log your first dump to discover your signature.")}</p>
            </>
          )}
        </section>
        <section className="content-card monthly-card">
          <h3>{tr("A year of letting go.")}</h3>
          <div
            className="monthly-chart"
            role="img"
            aria-label={months.map((m) => `${m.label}: ${m.count}`).join(", ")}
          >
            {months.map((m) => (
              <div key={m.label}>
                <b>{m.count}</b>
                <div className="monthly-track">
                  <span
                    style={{
                      height: `${Math.max(2, (m.count / Math.max(1, ...months.map((m) => m.count))) * 100)}%`,
                    }}
                  />
                </div>
                <small>{m.label}</small>
              </div>
            ))}
          </div>
        </section>
      </div>
      <button
        className="primary-button share-wrapped"
        onClick={share}
        disabled={sharing}
      >
        <Download size={17} />
        {sharing
          ? tr("Preparing your year…")
          : tr("Save or share your Wrapped")}
      </button>
      <p className="view-footnote">
        {tr(
          "Your share card includes totals and ratings. Photos, locations, and blood notes stay private.",
        )}
      </p>
    </div>
  );
}
