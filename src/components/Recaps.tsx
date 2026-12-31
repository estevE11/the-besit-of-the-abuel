import { useMemo, useState } from "react";
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  Ghost,
  Sparkles,
  Star,
  Sunrise,
  TrendingDown,
  TrendingUp,
  Minus,
  Trophy,
  Users,
  ArrowUpRight,
  CalendarCheck,
  Award,
} from "lucide-react";
import { APP_NAME } from "../lib/brand";
import { t as tr, tx, formatNumber } from "../lib/language";
import { useLanguage } from "../lib/useLanguage";
import { TYPES, type Page } from "../lib/model";
import {
  circleRecap,
  formatDayNameAndDate,
  formatShortDate,
  individualRecap,
  type CircleAwardId,
  type RecapDay,
  type RecapKind,
} from "../lib/recaps";
import type { AppData } from "../lib/useData";
import { Avatar, Stool } from "./Art";
import "./Recaps.css";

type Audience = "me" | "circle";

function deltaText(delta: number, kind: RecapKind): string {
  if (delta === 0) {
    return kind === "week" ? tr("Same as last week") : tr("Same as last month");
  }
  const abs = formatNumber(Math.abs(delta));
  if (delta > 0) {
    return kind === "week"
      ? tx("+{0} vs last week", [abs])
      : tx("+{0} vs last month", [abs]);
  }
  return kind === "week"
    ? tx("-{0} vs last week", [abs])
    : tx("-{0} vs last month", [abs]);
}

function awardIcon(id: CircleAwardId) {
  if (id === "regular") return <Trophy size={18} />;
  if (id === "rated") return <Star size={18} />;
  if (id === "perfect") return <Sparkles size={18} />;
  return <Ghost size={18} />;
}

function awardValueText(id: CircleAwardId, value: number): string {
  if (id === "regular") {
    return value === 1
      ? tx("{0} dump", [formatNumber(value)])
      : tx("{0} dumps", [formatNumber(value)]);
  }
  if (id === "rated") return `${formatNumber(value, 1)}/5`;
  if (id === "perfect") {
    return value === 1
      ? tx("{0} perfect", [formatNumber(value)])
      : tx("{0} perfects", [formatNumber(value)]);
  }
  return value === 1
    ? tx("{0} false alarm", [formatNumber(value)])
    : tx("{0} false alarms", [formatNumber(value)]);
}

function shouldShowMonthTick(index: number, total: number): boolean {
  const dayNum = index + 1;
  if (dayNum === 1 || dayNum === total) return true;
  if (dayNum % 5 === 0 && total - dayNum >= 2) return true;
  return false;
}

function DayRhythmChart({
  days,
  kind,
  title,
  total,
}: {
  days: RecapDay[];
  kind: RecapKind;
  title: string;
  total: number;
}) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const peak = Math.max(0, ...days.map((d) => d.count));
  return (
    <section className="content-card recap-chart-card">
      <div className="aside-heading">
        <h3>{title}</h3>
        <span className="pill">
          {total === 1
            ? tx("{0} dump", [formatNumber(total)])
            : tx("{0} dumps", [formatNumber(total)])}
        </span>
      </div>
      <div
        className={`recap-bar-chart ${kind === "month" ? "is-month" : "is-week"}`}
        style={{ "--days-count": days.length } as React.CSSProperties}
        role="img"
        aria-label={days
          .map((d) => tx("{0}: {1} dumps", [d.date, d.count]))
          .join(", ")}
      >
        {days.map((day, index) => {
          const isPeak = peak > 0 && day.count === peak;
          const heightPct = day.count
            ? Math.max(12, Math.round((day.count / max) * 100))
            : 4;
          const showLabel =
            kind === "week" || shouldShowMonthTick(index, days.length);
          return (
            <div
              key={day.date}
              className={`recap-bar-col ${isPeak ? "is-peak" : ""} ${day.count === 0 ? "is-empty" : ""}`}
              title={tx("{0}: {1} dumps", [
                formatShortDate(day.date),
                day.count,
              ])}
            >
              <span className="recap-bar-count">
                {kind === "week" || isPeak ? day.count : ""}
              </span>
              <div className="recap-bar-track">
                <div
                  className="recap-bar-fill"
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span className="recap-bar-label">
                {showLabel ? day.label : ""}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize = 24,
  weight = "bold",
) {
  let size = startSize;
  ctx.font = `${weight} ${size}px sans-serif`;
  while (ctx.measureText(text).width > maxWidth && size > minSize) {
    size -= 2;
    ctx.font = `${weight} ${size}px sans-serif`;
  }
}

export default function Recaps({
  data,
  notify,
  navigate,
}: {
  data: AppData;
  notify: (message: string) => void;
  navigate: (page: Page) => void;
}) {
  const { language } = useLanguage();
  const [kind, setKind] = useState<RecapKind>("week");
  const [audience, setAudience] = useState<Audience>("me");
  const [offset, setOffset] = useState(0);
  const [sharing, setSharing] = useState(false);

  const zone = data.profile.timezone;
  const people = useMemo(
    () => [data.profile, ...data.friends],
    [data.profile, data.friends],
  );

  const mine = useMemo(
    () => individualRecap(data.entries, data.profile.id, kind, zone, offset),
    [data.entries, data.profile.id, kind, zone, offset, language],
  );

  const circle = useMemo(
    () =>
      circleRecap(data.entries, people, data.profile.id, kind, zone, offset),
    [data.entries, people, data.profile.id, kind, zone, offset, language],
  );

  const period = audience === "me" ? mine.period : circle.period;

  function changeKind(next: RecapKind) {
    if (next === kind) return;
    setKind(next);
    setOffset(0);
  }

  async function shareCard() {
    setSharing(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext("2d")!;

      ctx.fillStyle = "#e7edcc";
      ctx.fillRect(0, 0, 1080, 1350);

      ctx.fillStyle = "#304d3c";
      ctx.font = "bold 36px sans-serif";
      ctx.fillText(APP_NAME, 80, 108);

      const eyebrowText =
        audience === "me"
          ? kind === "week"
            ? tr("WEEKLY RECAP")
            : tr("MONTHLY RECAP")
          : kind === "week"
            ? tr("CIRCLE WEEKLY RECAP")
            : tr("CIRCLE MONTHLY RECAP");
      ctx.font = "bold 24px sans-serif";
      ctx.fillStyle = "#5c7550";
      ctx.fillText(eyebrowText, 80, 158);

      ctx.fillStyle = "#304d3c";
      fitText(ctx, period.label, 920, 68, 34);
      ctx.fillText(period.label, 80, 260, 920);

      if (audience === "me") {
        const headline =
          kind === "week"
            ? tx("{0}’s week in relief.", [data.profile.display_name])
            : tx("{0}’s month in relief.", [data.profile.display_name]);
        fitText(ctx, headline, 920, 48, 28, "600");
        ctx.fillStyle = "#4d6746";
        ctx.fillText(headline, 80, 336, 920);

        ctx.fillStyle = "#304d3c";
        ctx.font = "bold 210px sans-serif";
        ctx.fillText(formatNumber(mine.total), 80, 590);

        ctx.font = "38px sans-serif";
        ctx.fillStyle = "#4d6746";
        ctx.fillText(
          mine.total === 1
            ? tr("dump logged.")
            : tr("dumps logged."),
          80,
          652,
        );

        ctx.font = "bold 32px sans-serif";
        ctx.fillStyle = "#5c7550";
        ctx.fillText(deltaText(mine.deltaTotal, kind), 80, 710, 920);

        ctx.fillStyle = "#ccd7ad";
        ctx.fillRect(80, 765, 920, 2);

        ctx.fillStyle = "#304d3c";
        ctx.font = "bold 62px sans-serif";
        ctx.fillText(`${formatNumber(mine.average, 1)}/5`, 80, 868);
        ctx.fillText(formatNumber(mine.perfect), 410, 868);
        ctx.fillText(formatNumber(mine.activeDays), 720, 868);

        ctx.font = "28px sans-serif";
        ctx.fillStyle = "#5c7550";
        ctx.fillText(tr("Average rating"), 80, 916);
        ctx.fillText(tr("Perfect poops"), 410, 916);
        ctx.fillText(tr("Active days"), 720, 916);

        if (mine.topType) {
          const typeLabel = `${tr("Type ")}${mine.topType} · ${tr(TYPES[mine.topType - 1].title)}`;
          ctx.fillStyle = "#304d3c";
          fitText(ctx, typeLabel, 920, 42, 26);
          ctx.fillText(typeLabel, 80, 1040, 920);
          ctx.font = "26px sans-serif";
          ctx.fillStyle = "#5c7550";
          ctx.fillText(tr("Signature type"), 80, 1084);
        }
      } else {
        const headline =
          kind === "week"
            ? tr("Your circle’s week in relief.")
            : tr("Your circle’s month in relief.");
        fitText(ctx, headline, 920, 48, 28, "600");
        ctx.fillStyle = "#4d6746";
        ctx.fillText(headline, 80, 336, 920);

        ctx.fillStyle = "#304d3c";
        ctx.font = "bold 190px sans-serif";
        ctx.fillText(formatNumber(circle.totalDumps), 80, 565);

        ctx.font = "36px sans-serif";
        ctx.fillStyle = "#4d6746";
        ctx.fillText(
          circle.totalDumps === 1
            ? tr("shared dump together.")
            : tr("shared dumps together."),
          80,
          622,
        );

        ctx.font = "bold 30px sans-serif";
        ctx.fillStyle = "#5c7550";
        ctx.fillText(deltaText(circle.deltaTotal, kind), 80, 676, 920);

        ctx.fillStyle = "#ccd7ad";
        ctx.fillRect(80, 720, 920, 2);

        ctx.fillStyle = "#304d3c";
        ctx.font = "bold 54px sans-serif";
        ctx.fillText(`${formatNumber(circle.averageRating, 1)}/5`, 80, 805);
        ctx.fillText(formatNumber(circle.totalPerfect), 410, 805);
        ctx.fillText(
          `${circle.activeMembers}/${people.length}`,
          720,
          805,
        );

        ctx.font = "26px sans-serif";
        ctx.fillStyle = "#5c7550";
        ctx.fillText(tr("Circle average"), 80, 848);
        ctx.fillText(tr("Perfect poops"), 410, 848);
        ctx.fillText(tr("Active friends"), 720, 848);

        ctx.fillStyle = "#304d3c";
        ctx.font = "bold 24px sans-serif";
        ctx.fillText(tr("CIRCLE LEADERBOARD"), 80, 926);

        circle.leaderboard.slice(0, 5).forEach((row, idx) => {
          const y = 982 + idx * 54;
          ctx.fillStyle = "#304d3c";
          ctx.font = "bold 32px sans-serif";
          ctx.fillText(`${idx + 1}. ${row.person.display_name}`, 80, y, 540);
          ctx.textAlign = "right";
          ctx.fillText(
            `${formatNumber(row.total)} · ${formatNumber(row.average, 1)}/5`,
            1000,
            y,
          );
          ctx.textAlign = "left";
        });
      }

      ctx.fillStyle = "#304d3c";
      ctx.fillRect(80, 1210, 920, 2);
      ctx.font = "28px sans-serif";
      ctx.fillStyle = "#4d6746";
      ctx.fillText(
        tr("Good shit. Good company. Totals only — private notes stay off."),
        80,
        1272,
        920,
      );

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(tr("Could not export.")))),
          "image/png",
        ),
      );
      const filename = `${APP_NAME} - ${audience === "me" ? "recap" : "circle-recap"} - ${period.start}.png`;
      const file = new File([blob], filename, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${APP_NAME} — ${period.label}`,
        });
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        notify(tr("Your recap is ready to share."));
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") notify((e as Error).message);
    } finally {
      setSharing(false);
    }
  }

  const maxMemberTotal = Math.max(
    1,
    ...circle.leaderboard.map((row) => row.total),
  );

  return (
    <div className="recaps-view">
      <div className="view-title">
        <div>
          <span className="eyebrow">{tr("WEEK BY WEEK. MONTH BY MONTH.")}</span>
          <h1>
            {tr("Your recaps")}
            <span>.</span>
          </h1>
          <p>
            {tr(
              "Look back on your rhythm — solo or alongside your inner circle.",
            )}
          </p>
        </div>
        <span className="recaps-badge">
          <CalendarRange size={16} />
          {zone.split("/").pop()?.replaceAll("_", " ")}
        </span>
      </div>

      <div className="recaps-controls">
        <div className="recaps-segmented-row">
          <div
            className="segmented"
            role="group"
            aria-label={tr("Recap period")}
          >
            <button
              type="button"
              className={kind === "week" ? "active" : ""}
              aria-pressed={kind === "week"}
              onClick={() => changeKind("week")}
            >
              {tr("Weekly")}
            </button>
            <button
              type="button"
              className={kind === "month" ? "active" : ""}
              aria-pressed={kind === "month"}
              onClick={() => changeKind("month")}
            >
              {tr("Monthly")}
            </button>
          </div>

          <div
            className="segmented"
            role="group"
            aria-label={tr("Recap audience")}
          >
            <button
              type="button"
              className={audience === "me" ? "active" : ""}
              aria-pressed={audience === "me"}
              onClick={() => setAudience("me")}
            >
              {tr("Just me")}
            </button>
            <button
              type="button"
              className={audience === "circle" ? "active" : ""}
              aria-pressed={audience === "circle"}
              onClick={() => setAudience("circle")}
            >
              {tr("With friends")}
            </button>
          </div>
        </div>

        <div className="recap-stepper">
          <button
            type="button"
            className="recap-step-btn"
            aria-label={tr("Previous period")}
            onClick={() => setOffset((current) => current - 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <span className="recap-period-label">{period.label}</span>
          <button
            type="button"
            className="recap-step-btn"
            aria-label={tr("Next period")}
            disabled={period.isCurrent}
            onClick={() => setOffset((current) => Math.min(0, current + 1))}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {audience === "me" ? (
        <>
          <section className="recap-hero" aria-label={tr("Personal recap")}>
            <div className="recap-hero-top">
              <span>
                {kind === "week" ? tr("WEEKLY RECAP") : tr("MONTHLY RECAP")}
              </span>
              <span
                className={`recap-delta ${mine.deltaTotal > 0 ? "up" : mine.deltaTotal < 0 ? "down" : "flat"}`}
              >
                {mine.deltaTotal > 0 ? (
                  <TrendingUp size={13} />
                ) : mine.deltaTotal < 0 ? (
                  <TrendingDown size={13} />
                ) : (
                  <Minus size={13} />
                )}
                {deltaText(mine.deltaTotal, kind)}
              </span>
            </div>

            <div className="recap-hero-main">
              <div className="recap-big-number">
                {formatNumber(mine.total)}
                <span>
                  {mine.total === 1 ? tr("dump logged") : tr("dumps logged")}
                </span>
              </div>
              <p className="recap-hero-sub">
                {mine.total === 0
                  ? tr("Quiet stretch. Your next log will kick things off.")
                  : kind === "week"
                    ? tr("Every session counts toward a lighter week.")
                    : tr("A whole month of showing up, charted cleanly.")}
              </p>
            </div>

            <div className="recap-hero-metrics">
              <div>
                <span className="recap-metric-label">
                  <Star size={14} />
                  {tr("Average rating")}
                </span>
                <strong>
                  {formatNumber(mine.average, 1)}
                  <small>/5</small>
                </strong>
              </div>
              <div>
                <span className="recap-metric-label">
                  <Sparkles size={14} />
                  {tr("Perfect poops")}
                </span>
                <strong>{formatNumber(mine.perfect)}</strong>
              </div>
              <div>
                <span className="recap-metric-label">
                  <Ghost size={14} />
                  {tr("False alarms")}
                </span>
                <strong>{formatNumber(mine.fake)}</strong>
              </div>
              <div>
                <span className="recap-metric-label">
                  <CalendarCheck size={14} />
                  {tr("Active days")}
                </span>
                <strong>
                  {formatNumber(mine.activeDays)}
                  <small>/{mine.days.length}</small>
                </strong>
              </div>
            </div>
          </section>

          <DayRhythmChart
            days={mine.days}
            kind={kind}
            title={tr("Daily rhythm")}
            total={mine.total}
          />

          <div className="recap-highlights">
            <article className="content-card recap-highlight-card">
              <span className="eyebrow">{tr("SIGNATURE TYPE")}</span>
              {mine.topType ? (
                <>
                  <div className="recap-highlight-visual">
                    <Stool type={mine.topType} />
                  </div>
                  <strong>
                    {tr("Type ")}
                    {mine.topType}
                  </strong>
                  <p>{tr(TYPES[mine.topType - 1].title)}</p>
                </>
              ) : (
                <>
                  <div className="recap-highlight-visual muted">
                    <Ghost size={28} />
                  </div>
                  <strong>—</strong>
                  <p>{tr("No logs in this period yet.")}</p>
                </>
              )}
            </article>

            <article className="content-card recap-highlight-card">
              <span className="eyebrow">{tr("BUSIEST DAY")}</span>
              <div className="recap-highlight-visual accent">
                <CalendarRange size={24} />
              </div>
              {mine.busiestDay ? (
                <>
                  <strong>{formatDayNameAndDate(mine.busiestDay.date)}</strong>
                  <p>
                    {mine.busiestDay.count === 1
                      ? tx("{0} dump", [formatNumber(mine.busiestDay.count)])
                      : tx("{0} dumps", [formatNumber(mine.busiestDay.count)])}
                  </p>
                </>
              ) : (
                <>
                  <strong>—</strong>
                  <p>{tr("No logs in this period yet.")}</p>
                </>
              )}
            </article>

            <article className="content-card recap-highlight-card">
              <span className="eyebrow">{tr("PEAK HOUR")}</span>
              <div className="recap-highlight-visual accent">
                <Sunrise size={24} />
              </div>
              <strong>
                {mine.topHour === null
                  ? "—"
                  : `${String(mine.topHour).padStart(2, "0")}:00`}
              </strong>
              <p>
                {mine.topHour === null
                  ? tr("No logs in this period yet.")
                  : tr("Your most popular hour.")}
              </p>
            </article>

            <article className="content-card recap-highlight-card">
              <span className="eyebrow">{tr("BEST STREAK")}</span>
              <div className="recap-highlight-visual accent">
                <Flame size={24} />
              </div>
              <strong>
                {mine.bestStreak === 1
                  ? tx("{0} day", [formatNumber(mine.bestStreak)])
                  : tx("{0} days", [formatNumber(mine.bestStreak)])}
              </strong>
              <p>{tr("Longest run inside this period.")}</p>
            </article>
          </div>

          <div className="recap-actions">
            <button
              type="button"
              className="primary-button"
              onClick={shareCard}
              disabled={sharing}
            >
              <Download size={17} />
              {sharing
                ? tr("Preparing your recap…")
                : tr("Save or share recap")}
            </button>
          </div>
          <p className="view-footnote">
            {tr(
              "Your share card includes totals and ratings only. Photos, locations, blood notes, and comments stay private.",
            )}
          </p>
        </>
      ) : (
        <>
          {data.friends.length === 0 && (
            <section className="content-card recap-empty-friends">
              <div className="recap-empty-friends-icon">
                <Users size={26} />
              </div>
              <div>
                <h3>{tr("Recaps are even better together.")}</h3>
                <p>
                  {tr(
                    "Invite a friend to your circle to compare counts, climb the leaderboard, and unlock friendly superlatives.",
                  )}
                </p>
              </div>
              <button
                type="button"
                className="secondary-button"
                onClick={() => navigate("circle")}
              >
                {tr("Go to Your circle")}
                <ArrowUpRight size={15} />
              </button>
            </section>
          )}

          <section className="recap-hero is-circle" aria-label={tr("Circle recap")}>
            <div className="recap-hero-top">
              <span>
                {kind === "week"
                  ? tr("CIRCLE WEEKLY RECAP")
                  : tr("CIRCLE MONTHLY RECAP")}
              </span>
              <span
                className={`recap-delta ${circle.deltaTotal > 0 ? "up" : circle.deltaTotal < 0 ? "down" : "flat"}`}
              >
                {circle.deltaTotal > 0 ? (
                  <TrendingUp size={13} />
                ) : circle.deltaTotal < 0 ? (
                  <TrendingDown size={13} />
                ) : (
                  <Minus size={13} />
                )}
                {deltaText(circle.deltaTotal, kind)}
              </span>
            </div>

            <div className="recap-hero-main">
              <div className="recap-big-number">
                {formatNumber(circle.totalDumps)}
                <span>
                  {circle.totalDumps === 1
                    ? tr("shared dump together")
                    : tr("shared dumps together")}
                </span>
              </div>
              <div className="avatar-stack">
                {people.slice(0, 5).map((person) => (
                  <Avatar
                    key={person.id}
                    name={person.display_name}
                    color={person.avatar_color}
                  />
                ))}
              </div>
            </div>

            <div className="recap-hero-metrics">
              <div>
                <span className="recap-metric-label">
                  <Star size={14} />
                  {tr("Circle average")}
                </span>
                <strong>
                  {formatNumber(circle.averageRating, 1)}
                  <small>/5</small>
                </strong>
              </div>
              <div>
                <span className="recap-metric-label">
                  <Sparkles size={14} />
                  {tr("Perfect poops")}
                </span>
                <strong>{formatNumber(circle.totalPerfect)}</strong>
              </div>
              <div>
                <span className="recap-metric-label">
                  <Users size={14} />
                  {tr("Active friends")}
                </span>
                <strong>
                  {formatNumber(circle.activeMembers)}
                  <small>/{people.length}</small>
                </strong>
              </div>
              <div>
                <span className="recap-metric-label">
                  <CalendarRange size={14} />
                  {tr("Busiest day")}
                </span>
                <strong className="recap-metric-compact">
                  {circle.busiestDay
                    ? formatShortDate(circle.busiestDay.date)
                    : "—"}
                </strong>
              </div>
            </div>
          </section>

          {circle.awards.length > 0 && (
            <section className="recap-awards-section">
              <div className="recap-section-heading">
                <Award size={17} />
                <h3>{tr("Circle superlatives")}</h3>
              </div>
              <div className="recap-awards-grid">
                {circle.awards.map((award) => (
                  <article className="content-card recap-award-card" key={award.id}>
                    <div className="recap-award-top">
                      <span className={`recap-award-icon is-${award.id}`}>
                        {awardIcon(award.id)}
                      </span>
                      <span className="eyebrow">{tr(award.title)}</span>
                    </div>
                    <div className="recap-award-person">
                      <Avatar
                        name={award.person.display_name}
                        color={award.person.avatar_color}
                      />
                      <div>
                        <strong>{award.person.display_name}</strong>
                        <span>{awardValueText(award.id, award.value)}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          <section className="content-card recap-leaderboard-card">
            <div className="aside-heading">
              <h3>{tr("Friend leaderboard")}</h3>
              <span className="pill">
                {circle.totalDumps === 1
                  ? tx("{0} shared", [formatNumber(circle.totalDumps)])
                  : tx("{0} shared", [formatNumber(circle.totalDumps)])}
              </span>
            </div>
            <div className="recap-leaderboard">
              {circle.leaderboard.map((row, index) => (
                <div
                  className={`recap-leader-row ${row.isViewer ? "is-viewer" : ""}`}
                  key={row.person.id}
                >
                  <span className="recap-rank">{index + 1}</span>
                  <Avatar
                    name={row.person.display_name}
                    color={row.person.avatar_color}
                    size="small"
                  />
                  <div className="recap-leader-main">
                    <div className="recap-leader-name-row">
                      <strong>
                        {row.person.display_name}
                        {row.isViewer && (
                          <span className="recap-you-pill">{tr("You")}</span>
                        )}
                      </strong>
                      <b className="recap-leader-count">
                        {formatNumber(row.total)}
                        <small>{row.sharePct}%</small>
                      </b>
                    </div>
                    <div className="recap-leader-bar">
                      <div
                        style={{
                          width: `${row.total ? Math.max(6, (row.total / maxMemberTotal) * 100) : 0}%`,
                        }}
                      />
                    </div>
                    <div className="recap-leader-meta">
                      <span>
                        <Star size={12} />
                        {formatNumber(row.average, 1)}/5
                      </span>
                      <span>
                        <Sparkles size={12} />
                        {formatNumber(row.perfect)}
                      </span>
                      {row.topType ? (
                        <span className="recap-leader-type">
                          <Stool type={row.topType} />
                          {tr("T")}
                          {row.topType}
                        </span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <DayRhythmChart
            days={circle.days}
            kind={kind}
            title={tr("Combined daily activity")}
            total={circle.totalDumps}
          />

          <div className="recap-actions">
            <button
              type="button"
              className="primary-button"
              onClick={shareCard}
              disabled={sharing}
            >
              <Download size={17} />
              {sharing
                ? tr("Preparing your recap…")
                : tr("Save or share circle recap")}
            </button>
          </div>
          <p className="view-footnote">
            {tr(
              "Only circle-shared logs appear here. Private logs, photos, locations, blood notes, and comments are never included.",
            )}
          </p>
        </>
      )}
    </div>
  );
}
