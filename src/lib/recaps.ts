import { Temporal } from "@js-temporal/polyfill";
import { getLocale, t } from "./language.js";
import { localDate, type Entry, type Profile } from "./model.js";

export type RecapKind = "week" | "month";

export type RecapPeriod = {
  kind: RecapKind;
  start: string;
  end: string;
  previousStart: string;
  previousEnd: string;
  label: string;
  shortLabel: string;
  isCurrent: boolean;
};

export type RecapDay = {
  date: string;
  label: string;
  count: number;
};

export type BusiestDay = {
  date: string;
  count: number;
} | null;

export type IndividualRecap = {
  period: RecapPeriod;
  total: number;
  previousTotal: number;
  deltaTotal: number;
  fake: number;
  average: number;
  previousAverage: number;
  perfect: number;
  blood: number;
  smell: number;
  counts: number[];
  topType: number | null;
  topHour: number | null;
  activeDays: number;
  busiestDay: BusiestDay;
  bestStreak: number;
  days: RecapDay[];
};

export type CircleLeaderboardRow = {
  person: Profile;
  total: number;
  average: number;
  perfect: number;
  fake: number;
  topType: number | null;
  sharePct: number;
  isViewer: boolean;
};

export type CircleAwardId = "regular" | "rated" | "perfect" | "fake";

export type CircleAward = {
  id: CircleAwardId;
  title: string;
  person: Profile;
  value: number;
};

export type CircleRecap = {
  period: RecapPeriod;
  totalDumps: number;
  previousTotal: number;
  deltaTotal: number;
  averageRating: number;
  totalPerfect: number;
  totalFake: number;
  activeMembers: number;
  busiestDay: BusiestDay;
  days: RecapDay[];
  leaderboard: CircleLeaderboardRow[];
  awards: CircleAward[];
};

function plainDateToUtcNoon(date: Temporal.PlainDate): Date {
  return new Date(Date.UTC(date.year, date.month - 1, date.day, 12, 0, 0));
}

function capitalize(value: string): string {
  return value ? value[0].toLocaleUpperCase(getLocale()) + value.slice(1) : "";
}

export function formatShortDate(dateIso: string): string {
  const date = Temporal.PlainDate.from(dateIso);
  return new Intl.DateTimeFormat(getLocale(), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(plainDateToUtcNoon(date));
}

export function formatDayNameAndDate(dateIso: string): string {
  const date = Temporal.PlainDate.from(dateIso);
  return new Intl.DateTimeFormat(getLocale(), {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(plainDateToUtcNoon(date));
}

export function recapPeriod(
  kind: RecapKind,
  zone: string,
  offset = 0,
  now?: Temporal.PlainDate,
): RecapPeriod {
  const today = now ?? Temporal.Now.plainDateISO(zone);
  const step = Math.trunc(offset);
  const locale = getLocale();

  let start: Temporal.PlainDate;
  let end: Temporal.PlainDate;
  let previousStart: Temporal.PlainDate;
  let previousEnd: Temporal.PlainDate;
  let label: string;
  let shortLabel: string;

  if (kind === "week") {
    const currentWeekStart = today.subtract({ days: today.dayOfWeek - 1 });
    start = currentWeekStart.add({ days: step * 7 });
    end = start.add({ days: 6 });
    previousStart = start.subtract({ days: 7 });
    previousEnd = start.subtract({ days: 1 });
    const startUtc = plainDateToUtcNoon(start);
    const endUtc = plainDateToUtcNoon(end);
    label = new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).formatRange(startUtc, endUtc);
    shortLabel = new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).formatRange(startUtc, endUtc);
  } else {
    const currentMonthStart = today.with({ day: 1 });
    start = currentMonthStart.add({ months: step });
    end = start.with({ day: start.daysInMonth });
    previousStart = start.subtract({ months: 1 });
    previousEnd = previousStart.with({ day: previousStart.daysInMonth });
    const startUtc = plainDateToUtcNoon(start);
    label = capitalize(
      new Intl.DateTimeFormat(locale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(startUtc),
    );
    shortLabel = capitalize(
      new Intl.DateTimeFormat(locale, {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(startUtc),
    );
  }

  return {
    kind,
    start: start.toString(),
    end: end.toString(),
    previousStart: previousStart.toString(),
    previousEnd: previousEnd.toString(),
    label,
    shortLabel,
    isCurrent: step === 0,
  };
}

function buildDays(
  period: RecapPeriod,
  countsByDate: Map<string, number>,
): RecapDay[] {
  const locale = getLocale();
  const weekdayFmt = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    timeZone: "UTC",
  });
  const start = Temporal.PlainDate.from(period.start);
  const end = Temporal.PlainDate.from(period.end);
  const days: RecapDay[] = [];
  for (
    let day = start;
    Temporal.PlainDate.compare(day, end) <= 0;
    day = day.add({ days: 1 })
  ) {
    const iso = day.toString();
    const label =
      period.kind === "week"
        ? weekdayFmt.format(plainDateToUtcNoon(day)).replace(/\.$/, "")
        : String(day.day);
    days.push({
      date: iso,
      label,
      count: countsByDate.get(iso) ?? 0,
    });
  }
  return days;
}

function findBusiestDay(days: RecapDay[]): BusiestDay {
  let best: BusiestDay = null;
  for (const day of days) {
    if (day.count > 0 && (!best || day.count > best.count)) {
      best = { date: day.date, count: day.count };
    }
  }
  return best;
}

function findBestStreak(days: RecapDay[]): number {
  let best = 0;
  let run = 0;
  for (const day of days) {
    if (day.count > 0) {
      run++;
      if (run > best) best = run;
    } else {
      run = 0;
    }
  }
  return best;
}

function countTypes(real: Entry[]): number[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const entry of real) {
    for (const type of entry.types) {
      if (type >= 1 && type <= 7) counts[type - 1]++;
    }
  }
  return counts;
}

function pickTopType(counts: number[]): number | null {
  const max = Math.max(...counts);
  return max > 0 ? counts.indexOf(max) + 1 : null;
}

function averageRating(real: Entry[]): number {
  return real.length
    ? real.reduce((sum, entry) => sum + entry.rating, 0) / real.length
    : 0;
}

export function individualRecap(
  entries: Entry[],
  userId: string,
  kind: RecapKind,
  zone: string,
  offset = 0,
  now?: Temporal.PlainDate,
): IndividualRecap {
  const period = recapPeriod(kind, zone, offset, now);
  const inPeriod: Entry[] = [];
  const inPrevious: Entry[] = [];
  const countsByDate = new Map<string, number>();

  for (const entry of entries) {
    if (entry.user_id !== userId) continue;
    const date = localDate(entry.occurred_at, zone);
    if (date >= period.start && date <= period.end) {
      inPeriod.push(entry);
      if (!entry.fake) {
        countsByDate.set(date, (countsByDate.get(date) ?? 0) + 1);
      }
    } else if (date >= period.previousStart && date <= period.previousEnd) {
      inPrevious.push(entry);
    }
  }

  const real = inPeriod.filter((entry) => !entry.fake);
  const previousReal = inPrevious.filter((entry) => !entry.fake);
  const counts = countTypes(real);
  const hours = Array.from({ length: 24 }, () => 0);
  for (const entry of real) {
    const hour = Temporal.Instant.from(entry.occurred_at).toZonedDateTimeISO(
      zone,
    ).hour;
    hours[hour]++;
  }
  const maxHourCount = Math.max(...hours);
  const days = buildDays(period, countsByDate);
  const total = real.length;
  const previousTotal = previousReal.length;

  return {
    period,
    total,
    previousTotal,
    deltaTotal: total - previousTotal,
    fake: inPeriod.length - real.length,
    average: averageRating(real),
    previousAverage: averageRating(previousReal),
    perfect: real.filter((entry) => entry.perfect).length,
    blood: real.filter((entry) => entry.blood).length,
    smell: real.filter((entry) => entry.terrible_smell).length,
    counts,
    topType: pickTopType(counts),
    topHour: maxHourCount > 0 ? hours.indexOf(maxHourCount) : null,
    activeDays: days.filter((day) => day.count > 0).length,
    busiestDay: findBusiestDay(days),
    bestStreak: findBestStreak(days),
    days,
  };
}

export function circleRecap(
  entries: Entry[],
  people: Profile[],
  viewerId: string,
  kind: RecapKind,
  zone: string,
  offset = 0,
  now?: Temporal.PlainDate,
): CircleRecap {
  const period = recapPeriod(kind, zone, offset, now);
  const uniquePeople = new Map<string, Profile>();
  for (const person of people) {
    if (!uniquePeople.has(person.id)) uniquePeople.set(person.id, person);
  }
  const memberIds = new Set(uniquePeople.keys());

  const inPeriod: Entry[] = [];
  const inPrevious: Entry[] = [];
  const countsByDate = new Map<string, number>();
  const byMember = new Map<string, Entry[]>();
  for (const id of memberIds) byMember.set(id, []);

  for (const entry of entries) {
    // Privacy invariant: only circle-shared entries enter a circle recap.
    if (entry.visibility !== "circle") continue;
    if (!memberIds.has(entry.user_id)) continue;
    const date = localDate(entry.occurred_at, zone);
    if (date >= period.start && date <= period.end) {
      inPeriod.push(entry);
      byMember.get(entry.user_id)!.push(entry);
      if (!entry.fake) {
        countsByDate.set(date, (countsByDate.get(date) ?? 0) + 1);
      }
    } else if (date >= period.previousStart && date <= period.previousEnd) {
      inPrevious.push(entry);
    }
  }

  const real = inPeriod.filter((entry) => !entry.fake);
  const previousReal = inPrevious.filter((entry) => !entry.fake);
  const totalDumps = real.length;
  const previousTotal = previousReal.length;
  const days = buildDays(period, countsByDate);

  const leaderboard: CircleLeaderboardRow[] = [...uniquePeople.values()]
    .map((person) => {
      const memberEntries = byMember.get(person.id) ?? [];
      const memberReal = memberEntries.filter((entry) => !entry.fake);
      const memberTotal = memberReal.length;
      const memberCounts = countTypes(memberReal);
      return {
        person,
        total: memberTotal,
        average: averageRating(memberReal),
        perfect: memberReal.filter((entry) => entry.perfect).length,
        fake: memberEntries.length - memberTotal,
        topType: pickTopType(memberCounts),
        sharePct: totalDumps ? Math.round((memberTotal / totalDumps) * 100) : 0,
        isViewer: person.id === viewerId,
      };
    })
    .sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      if (b.average !== a.average) return b.average - a.average;
      return a.person.display_name.localeCompare(b.person.display_name);
    });

  const awards: CircleAward[] = [];
  if (leaderboard.length > 0 && leaderboard[0].total > 0) {
    awards.push({
      id: "regular",
      title: t("Most regular"),
      person: leaderboard[0].person,
      value: leaderboard[0].total,
    });
  }

  const ratedCandidates = leaderboard
    .filter((row) => row.total >= 1 && row.average > 0)
    .sort((a, b) => {
      if (b.average !== a.average) return b.average - a.average;
      if (b.total !== a.total) return b.total - a.total;
      return a.person.display_name.localeCompare(b.person.display_name);
    });
  if (ratedCandidates.length > 0) {
    awards.push({
      id: "rated",
      title: t("Highest rated"),
      person: ratedCandidates[0].person,
      value: ratedCandidates[0].average,
    });
  }

  const perfectCandidates = leaderboard
    .filter((row) => row.perfect > 0)
    .sort((a, b) => {
      if (b.perfect !== a.perfect) return b.perfect - a.perfect;
      if (b.total !== a.total) return b.total - a.total;
      return a.person.display_name.localeCompare(b.person.display_name);
    });
  if (perfectCandidates.length > 0) {
    awards.push({
      id: "perfect",
      title: t("Perfectionist"),
      person: perfectCandidates[0].person,
      value: perfectCandidates[0].perfect,
    });
  }

  const fakeCandidates = leaderboard
    .filter((row) => row.fake > 0)
    .sort((a, b) => {
      if (b.fake !== a.fake) return b.fake - a.fake;
      if (b.total !== a.total) return b.total - a.total;
      return a.person.display_name.localeCompare(b.person.display_name);
    });
  if (fakeCandidates.length > 0) {
    awards.push({
      id: "fake",
      title: t("False alarm champ"),
      person: fakeCandidates[0].person,
      value: fakeCandidates[0].fake,
    });
  }

  return {
    period,
    totalDumps,
    previousTotal,
    deltaTotal: totalDumps - previousTotal,
    averageRating: averageRating(real),
    totalPerfect: real.filter((entry) => entry.perfect).length,
    totalFake: inPeriod.length - real.length,
    activeMembers: leaderboard.filter((row) => row.total > 0).length,
    busiestDay: findBusiestDay(days),
    days,
    leaderboard,
    awards,
  };
}
