import { describe, it, expect, beforeEach } from "vitest";
import { Temporal } from "@js-temporal/polyfill";
import { setLanguage } from "../src/lib/language";
import {
  recapPeriod,
  individualRecap,
  circleRecap,
} from "../src/lib/recaps";
import type { Entry, Profile } from "../src/lib/model";

const makeProfile = (
  id: string,
  display_name: string,
  timezone = "UTC",
): Profile => ({
  id,
  display_name,
  timezone,
  push_enabled: false,
  avatar_color: "sage",
});

let seq = 0;
function makeEntry(overrides: Partial<Entry> = {}): Entry {
  seq++;
  const occurred_at = overrides.occurred_at ?? "2026-04-15T10:00:00Z";
  return {
    id:
      overrides.id ??
      `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
    user_id: overrides.user_id ?? "alice",
    occurred_at,
    created_at: overrides.created_at ?? occurred_at,
    local_date: overrides.local_date ?? "2026-04-15",
    timezone: overrides.timezone ?? "UTC",
    title: overrides.title ?? "Log",
    comment: overrides.comment ?? "",
    types: overrides.fake ? [] : (overrides.types ?? [4]),
    rating: overrides.fake ? 0 : (overrides.rating ?? 4),
    blood: overrides.fake ? false : (overrides.blood ?? false),
    perfect: overrides.fake ? false : (overrides.perfect ?? false),
    tryhard: overrides.fake ? false : (overrides.tryhard ?? false),
    fake: overrides.fake ?? false,
    terrible_smell: overrides.fake ? false : (overrides.terrible_smell ?? false),
    visibility: overrides.visibility ?? "circle",
    location: overrides.location ?? null,
    latitude: overrides.latitude ?? null,
    longitude: overrides.longitude ?? null,
    photo_path: overrides.photo_path ?? null,
  };
}

describe("recapPeriod", () => {
  beforeEach(() => {
    setLanguage("en", false);
  });

  it("computes ISO Monday–Sunday week boundaries including Sunday", () => {
    // 2026-04-19 is a Sunday; its ISO week is Mon 2026-04-13 .. Sun 2026-04-19
    const p = recapPeriod(
      "week",
      "UTC",
      0,
      Temporal.PlainDate.from("2026-04-19"),
    );
    expect(p.start).toBe("2026-04-13");
    expect(p.end).toBe("2026-04-19");
    expect(p.previousStart).toBe("2026-04-06");
    expect(p.previousEnd).toBe("2026-04-12");
    expect(p.isCurrent).toBe(true);
  });

  it("supports negative week offsets across month and year boundaries", () => {
    // 2027-01-01 is a Friday; ISO week is Mon 2026-12-28 .. Sun 2027-01-03
    const current = recapPeriod(
      "week",
      "UTC",
      0,
      Temporal.PlainDate.from("2027-01-01"),
    );
    expect(current.start).toBe("2026-12-28");
    expect(current.end).toBe("2027-01-03");
    expect(current.previousStart).toBe("2026-12-21");
    expect(current.previousEnd).toBe("2026-12-27");

    const prev = recapPeriod(
      "week",
      "UTC",
      -1,
      Temporal.PlainDate.from("2027-01-01"),
    );
    expect(prev.start).toBe("2026-12-21");
    expect(prev.end).toBe("2026-12-27");
    expect(prev.isCurrent).toBe(false);

    const twoBack = recapPeriod(
      "week",
      "UTC",
      -2,
      Temporal.PlainDate.from("2027-01-01"),
    );
    expect(twoBack.start).toBe("2026-12-14");
    expect(twoBack.end).toBe("2026-12-20");
  });

  it("computes calendar month boundaries with year rollover and leap February", () => {
    const jan = recapPeriod(
      "month",
      "UTC",
      0,
      Temporal.PlainDate.from("2026-01-15"),
    );
    expect(jan.start).toBe("2026-01-01");
    expect(jan.end).toBe("2026-01-31");
    expect(jan.previousStart).toBe("2025-12-01");
    expect(jan.previousEnd).toBe("2025-12-31");

    const leapFeb = recapPeriod(
      "month",
      "UTC",
      -1,
      Temporal.PlainDate.from("2024-03-31"),
    );
    expect(leapFeb.start).toBe("2024-02-01");
    expect(leapFeb.end).toBe("2024-02-29");
    expect(leapFeb.previousStart).toBe("2024-01-01");
    expect(leapFeb.previousEnd).toBe("2024-01-31");
    expect(leapFeb.isCurrent).toBe(false);
  });

  it("localizes month labels in Spanish", () => {
    setLanguage("es", false);
    const p = recapPeriod(
      "month",
      "Europe/Madrid",
      0,
      Temporal.PlainDate.from("2026-04-10"),
    );
    expect(p.label.toLowerCase()).toContain("abril");
    expect(p.label).toContain("2026");
  });
});

describe("individualRecap", () => {
  beforeEach(() => {
    setLanguage("en", false);
  });

  it("computes period stats, previous-period delta, streaks, busiest day, and excludes false alarms", () => {
    const now = Temporal.PlainDate.from("2026-04-19"); // Week: 2026-04-13..19, Prev: 2026-04-06..12
    const entries: Entry[] = [
      makeEntry({
        occurred_at: "2026-04-13T08:15:00Z", // Mon
        types: [4],
        rating: 5,
        perfect: true,
        terrible_smell: false,
      }),
      makeEntry({
        occurred_at: "2026-04-14T08:45:00Z", // Tue
        types: [3, 4],
        rating: 4,
        blood: true,
      }),
      makeEntry({
        occurred_at: "2026-04-14T20:00:00Z", // Tue (busiest day = 2)
        types: [4],
        rating: 3,
        terrible_smell: true,
      }),
      makeEntry({
        occurred_at: "2026-04-15T14:00:00Z", // Wed -> streak Mon-Tue-Wed = 3
        types: [2],
        rating: 4,
      }),
      makeEntry({
        occurred_at: "2026-04-16T09:00:00Z", // Thu false alarm -> excluded from totals/avg/streak
        fake: true,
      }),
      makeEntry({
        occurred_at: "2026-04-18T11:00:00Z",
        user_id: "bob", // different user -> ignored
        types: [1],
        rating: 1,
      }),
      // Previous week: 2 real dumps + 1 fake
      makeEntry({
        occurred_at: "2026-04-07T09:00:00Z",
        types: [5],
        rating: 2,
      }),
      makeEntry({
        occurred_at: "2026-04-10T09:00:00Z",
        types: [5],
        rating: 4,
      }),
      makeEntry({
        occurred_at: "2026-04-11T09:00:00Z",
        fake: true,
      }),
    ];

    const recap = individualRecap(entries, "alice", "week", "UTC", 0, now);
    expect(recap.total).toBe(4);
    expect(recap.previousTotal).toBe(2);
    expect(recap.deltaTotal).toBe(2);
    expect(recap.fake).toBe(1);
    expect(recap.average).toBe(4);
    expect(recap.previousAverage).toBe(3);
    expect(recap.perfect).toBe(1);
    expect(recap.blood).toBe(1);
    expect(recap.smell).toBe(1);
    expect(recap.counts).toEqual([0, 1, 1, 3, 0, 0, 0]);
    expect(recap.topType).toBe(4);
    expect(recap.topHour).toBe(8);
    expect(recap.activeDays).toBe(3);
    expect(recap.busiestDay).toEqual({ date: "2026-04-14", count: 2 });
    expect(recap.bestStreak).toBe(3);
    expect(recap.days).toHaveLength(7);
    expect(recap.days.map((d) => d.count)).toEqual([1, 2, 1, 0, 0, 0, 0]);
  });

  it("handles timezone boundaries accurately around midnight and month change", () => {
    // 2026-05-01T03:00:00Z is:
    // - 2026-04-30 22:00 CDT in America/Chicago (April)
    // - 2026-05-01 05:00 CEST in Europe/Madrid (May)
    const boundaryEntry = makeEntry({
      occurred_at: "2026-05-01T03:00:00Z",
      local_date: "2026-05-01", // stale stored date should not override localDate()
      types: [4],
      rating: 5,
    });
    const now = Temporal.PlainDate.from("2026-04-30");

    const chicagoApril = individualRecap(
      [boundaryEntry],
      "alice",
      "month",
      "America/Chicago",
      0,
      now,
    );
    expect(chicagoApril.total).toBe(1);
    expect(chicagoApril.topHour).toBe(22);
    expect(chicagoApril.busiestDay).toEqual({ date: "2026-04-30", count: 1 });

    const madridApril = individualRecap(
      [boundaryEntry],
      "alice",
      "month",
      "Europe/Madrid",
      0,
      now,
    );
    expect(madridApril.total).toBe(0);

    const madridMay = individualRecap(
      [boundaryEntry],
      "alice",
      "month",
      "Europe/Madrid",
      0,
      Temporal.PlainDate.from("2026-05-01"),
    );
    expect(madridMay.total).toBe(1);
    expect(madridMay.previousTotal).toBe(0);
    expect(madridMay.topHour).toBe(5);
    expect(madridMay.busiestDay).toEqual({ date: "2026-05-01", count: 1 });
  });

  it("handles empty periods and DST transition weeks cleanly", () => {
    // 2026-03-08 is US spring forward DST day (Sunday)
    const dstEntries = [
      makeEntry({ occurred_at: "2026-03-08T14:00:00Z", types: [3], rating: 4 }),
    ];
    const recap = individualRecap(
      dstEntries,
      "alice",
      "week",
      "America/Chicago",
      0,
      Temporal.PlainDate.from("2026-03-08"),
    );
    expect(recap.period.start).toBe("2026-03-02");
    expect(recap.period.end).toBe("2026-03-08");
    expect(recap.days).toHaveLength(7);
    expect(recap.total).toBe(1);

    const empty = individualRecap(
      [],
      "alice",
      "week",
      "UTC",
      -1,
      Temporal.PlainDate.from("2026-03-08"),
    );
    expect(empty.total).toBe(0);
    expect(empty.average).toBe(0);
    expect(empty.topType).toBeNull();
    expect(empty.topHour).toBeNull();
    expect(empty.busiestDay).toBeNull();
    expect(empty.bestStreak).toBe(0);
  });
});

describe("circleRecap", () => {
  beforeEach(() => {
    setLanguage("en", false);
  });

  it("excludes private entries of viewer and friends, sorts leaderboard, calculates shares, and awards superlatives", () => {
    const alice = makeProfile("alice", "Alice");
    const bob = makeProfile("bob", "Bob");
    const cara = makeProfile("cara", "Cara");
    const dan = makeProfile("dan", "Dan");
    const now = Temporal.PlainDate.from("2026-04-15");

    const entries: Entry[] = [
      makeEntry({
        user_id: "alice",
        occurred_at: "2026-04-13T08:00:00Z",
        types: [4],
        rating: 5,
        perfect: true,
        visibility: "circle",
      }),
      makeEntry({
        user_id: "alice",
        occurred_at: "2026-04-14T08:00:00Z",
        types: [4],
        rating: 3,
        visibility: "circle",
      }),
      makeEntry({
        user_id: "alice",
        occurred_at: "2026-04-15T08:00:00Z",
        types: [1],
        rating: 5,
        perfect: true,
        visibility: "private",
      }),
      makeEntry({
        user_id: "bob",
        occurred_at: "2026-04-14T12:00:00Z",
        types: [3],
        rating: 5,
        visibility: "circle",
      }),
      makeEntry({
        user_id: "bob",
        occurred_at: "2026-04-15T12:00:00Z",
        fake: true,
        visibility: "circle",
      }),
      makeEntry({
        user_id: "bob",
        occurred_at: "2026-04-15T15:00:00Z",
        fake: true,
        visibility: "circle",
      }),
      makeEntry({
        user_id: "bob",
        occurred_at: "2026-04-16T12:00:00Z",
        fake: true,
        visibility: "private",
      }),
      makeEntry({
        user_id: "cara",
        occurred_at: "2026-04-14T09:00:00Z",
        types: [4],
        rating: 5,
        visibility: "circle",
      }),
      makeEntry({
        user_id: "cara",
        occurred_at: "2026-04-15T09:00:00Z",
        types: [2],
        rating: 4,
        visibility: "circle",
      }),
      makeEntry({
        user_id: "dan",
        occurred_at: "2026-04-08T09:00:00Z",
        types: [4],
        rating: 4,
        visibility: "circle",
      }),
      makeEntry({
        user_id: "outsider",
        occurred_at: "2026-04-14T10:00:00Z",
        types: [4],
        rating: 5,
        visibility: "circle",
      }),
    ];

    const recap = circleRecap(
      entries,
      [alice, bob, cara, dan],
      alice.id,
      "week",
      "UTC",
      0,
      now,
    );

    expect(recap.totalDumps).toBe(5);
    expect(recap.previousTotal).toBe(1);
    expect(recap.deltaTotal).toBe(4);
    expect(recap.totalPerfect).toBe(1);
    expect(recap.totalFake).toBe(2);
    expect(recap.activeMembers).toBe(3);
    expect(recap.averageRating).toBeCloseTo((5 + 3 + 5 + 5 + 4) / 5, 5);
    expect(recap.busiestDay).toEqual({ date: "2026-04-14", count: 3 });

    expect(recap.leaderboard.map((r) => r.person.id)).toEqual([
      "cara",
      "alice",
      "bob",
      "dan",
    ]);
    expect(recap.leaderboard.map((r) => r.sharePct)).toEqual([40, 40, 20, 0]);
    expect(
      recap.leaderboard.find((r) => r.person.id === "alice")?.isViewer,
    ).toBe(true);

    expect(recap.awards.map((a) => [a.id, a.person.id, a.value])).toEqual([
      ["regular", "cara", 2],
      ["rated", "bob", 5],
      ["perfect", "alice", 1],
      ["fake", "bob", 2],
    ]);
  });

  it("omits unearned awards and breaks total+rating ties alphabetically", () => {
    const zara = makeProfile("zara", "Zara");
    const amir = makeProfile("amir", "Amir");
    const entries: Entry[] = [
      makeEntry({
        user_id: "zara",
        occurred_at: "2026-04-14T10:00:00Z",
        types: [4],
        rating: 4,
        perfect: false,
        visibility: "circle",
      }),
      makeEntry({
        user_id: "amir",
        occurred_at: "2026-04-14T11:00:00Z",
        types: [4],
        rating: 4,
        perfect: false,
        visibility: "circle",
      }),
    ];

    const recap = circleRecap(
      entries,
      [zara, amir],
      zara.id,
      "week",
      "UTC",
      0,
      Temporal.PlainDate.from("2026-04-15"),
    );

    expect(recap.leaderboard.map((r) => r.person.display_name)).toEqual([
      "Amir",
      "Zara",
    ]);
    expect(recap.awards.map((a) => a.id)).toEqual(["regular", "rated"]);
  });

  it("returns no awards when all entries are private", () => {
    const alice = makeProfile("alice", "Alice");
    const bob = makeProfile("bob", "Bob");
    const entries: Entry[] = [
      makeEntry({
        user_id: "alice",
        occurred_at: "2026-04-14T10:00:00Z",
        types: [4],
        rating: 5,
        perfect: true,
        visibility: "private",
      }),
    ];
    const recap = circleRecap(
      entries,
      [alice, bob],
      alice.id,
      "week",
      "UTC",
      0,
      Temporal.PlainDate.from("2026-04-15"),
    );
    expect(recap.totalDumps).toBe(0);
    expect(recap.activeMembers).toBe(0);
    expect(recap.awards).toEqual([]);
  });
});
