import { describe, it, expect } from "vitest";
import {
  entrySchema,
  normalizeEntry,
  statsFor,
  weekCounts,
  localDate,
  toInstant,
  yearEntries,
  type EntryInput,
  type Entry,
} from "../src/lib/model";
import { allowedEndpoint } from "../api/_lib/push";
const input: EntryInput = {
  id: "8f810bc2-e15f-4ac7-a78c-1d857d078e3c",
  occurred_at: "2025-01-01T04:30:00Z",
  timezone: "America/Chicago",
  title: "A mixed bag",
  comment: "hello",
  types: [3, 5],
  rating: 4,
  blood: false,
  perfect: true,
  tryhard: false,
  fake: false,
  terrible_smell: true,
  visibility: "circle",
  location: "Home",
  latitude: 42,
  longitude: -87,
  photo_path: null,
};
const entry: Entry = {
  ...input,
  user_id: "test",
  local_date: "2024-12-31",
  created_at: input.occurred_at,
};
describe("mixed types and false alarms", () => {
  it("accepts multiple types without counting them as multiple dumps", () => {
    expect(entrySchema.parse(input).types).toEqual([3, 5]);
    const s = statsFor([entry], "UTC");
    expect(s.total).toBe(1);
    expect(s.counts).toEqual([0, 0, 1, 0, 1, 0, 0]);
    expect(s.average).toBe(4);
  });
  it("requires at least one type for a real entry and prevents duplicate types", () => {
    expect(entrySchema.safeParse({ ...input, types: [] }).success).toBe(false);
    expect(entrySchema.safeParse({ ...input, types: [3, 3] }).success).toBe(
      false,
    );
    expect(entrySchema.safeParse({ ...input, types: [8] }).success).toBe(false);
  });
  it("clears every non-applicable field for a false alarm", () => {
    const result = normalizeEntry({ ...input, fake: true });
    expect(result).toMatchObject({
      types: [],
      rating: 0,
      title: "",
      comment: "",
      blood: false,
      perfect: false,
      tryhard: false,
      terrible_smell: false,
      location: null,
      latitude: null,
      longitude: null,
      photo_path: null,
    });
    const s = statsFor([{ ...entry, ...result }], "UTC");
    expect(s.total).toBe(0);
    expect(s.fake).toBe(1);
    expect(s.average).toBe(0);
    expect(s.counts).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
  it("retains the difference between zero stars and a positive rating", () => {
    expect(entrySchema.parse({ ...input, rating: 0 }).rating).toBe(0);
    expect(statsFor([{ ...entry, rating: 0 }, entry], "UTC").average).toBe(2);
  });
  it("sorts a mixed selection consistently", () =>
    expect(normalizeEntry({ ...input, types: [7, 1, 3] }).types).toEqual([
      1, 3, 7,
    ]));
});
describe("timezones and daylight saving", () => {
  it("places a Chicago log in its actual local year", () => {
    expect(localDate(input.occurred_at, "America/Chicago")).toBe("2024-12-31");
    expect(localDate(input.occurred_at, "Europe/Madrid")).toBe("2025-01-01");
    expect(yearEntries([entry], 2024, "America/Chicago")).toHaveLength(1);
    expect(yearEntries([entry], 2025, "Europe/Madrid")).toHaveLength(1);
  });
  it("rejects a skipped Chicago DST time", () =>
    expect(() => toInstant("2026-03-08T02:30", "America/Chicago")).toThrow(
      "daylight saving",
    ));
  it("requires a choice for repeated Chicago DST time", () => {
    expect(() => toInstant("2026-11-01T01:30", "America/Chicago")).toThrow();
    expect(toInstant("2026-11-01T01:30", "America/Chicago", "earlier")).toBe(
      "2026-11-01T06:30:00Z",
    );
    expect(toInstant("2026-11-01T01:30", "America/Chicago", "later")).toBe(
      "2026-11-01T07:30:00Z",
    );
  });
  it("handles the separate Madrid DST schedule", () => {
    expect(() => toInstant("2026-03-29T02:30", "Europe/Madrid")).toThrow();
    expect(toInstant("2026-10-25T02:30", "Europe/Madrid", "earlier")).toBe(
      "2026-10-25T00:30:00Z",
    );
    expect(toInstant("2026-10-25T02:30", "Europe/Madrid", "later")).toBe(
      "2026-10-25T01:30:00Z",
    );
  });
});
describe("hourly activity", () => {
  it("counts mixed logs once, excludes false alarms, and groups by the viewer's selected timezone", () => {
    const entries = [entry, { ...entry, fake: true }];
    const chicago = statsFor(entries, "America/Chicago");
    const madrid = statsFor(entries, "Europe/Madrid");
    expect(chicago.hours).toHaveLength(24);
    expect(chicago.hours[22]).toBe(1);
    expect(madrid.hours[5]).toBe(1);
    expect(chicago.hours.reduce((a, b) => a + b, 0)).toBe(chicago.total);
    expect(statsFor([], "UTC").hours).toEqual(Array(24).fill(0));
  });
  it("combines the two occurrences of a repeated DST hour", () => {
    const repeated = ["2026-11-01T06:30:00Z", "2026-11-01T07:30:00Z"].map(
      (occurred_at) => ({ ...entry, occurred_at }),
    );
    const stats = statsFor(repeated, "America/Chicago");
    expect(stats.hours[1]).toBe(2);
    expect(stats.hours.reduce((a, b) => a + b, 0)).toBe(2);
  });
});
describe("push endpoint validation", () => {
  it("accepts browser push services only", () => {
    expect(allowedEndpoint("https://fcm.googleapis.com/fcm/send/123")).toBe(
      true,
    );
    expect(
      allowedEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x"),
    ).toBe(true);
    expect(allowedEndpoint("https://web.push.apple.com/Qabc")).toBe(true);
  });
  it("rejects local services, credentials, ports, and lookalike domains", () => {
    for (const endpoint of [
      "http://127.0.0.1/",
      "https://169.254.169.254/",
      "https://fcm.googleapis.com.evil.test/",
      "https://fcm.googleapis.com@evil.test/",
      "https://user:password@fcm.googleapis.com/",
      "https://fcm.googleapis.com:444/",
    ])
      expect(allowedEndpoint(endpoint)).toBe(false);
  });
});

describe("calendar-week charts", () => {
  it("builds Monday to Sunday in the chosen zone and excludes adjacent weeks", () => {
    const records = [
      "2027-01-04T05:59:59Z",
      "2027-01-04T06:00:00Z",
      "2027-01-11T05:59:59Z",
      "2027-01-11T06:00:00Z",
    ].map((occurred_at) => ({ ...entry, occurred_at }));
    const days = weekCounts(records, "America/Chicago", "2027-01-04");
    expect(days.map((day) => day.date)).toEqual([
      "2027-01-04",
      "2027-01-05",
      "2027-01-06",
      "2027-01-07",
      "2027-01-08",
      "2027-01-09",
      "2027-01-10",
    ]);
    expect(days.map((day) => day.count)).toEqual([1, 0, 0, 0, 0, 0, 1]);
  });
});
