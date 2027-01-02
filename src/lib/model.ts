import { z } from "zod";
import { Temporal } from "@js-temporal/polyfill";
import { getLocale, t, tx } from "./language.js";

export const TYPES = [
  { id: 1, title: "Little pebbles", description: "Separate, hard lumps" },
  { id: 2, title: "Lumpy log", description: "Sausage-shaped, but lumpy" },
  { id: 3, title: "Cracked log", description: "A log with surface cracks" },
  {
    id: 4,
    title: "Smooth operator",
    description: "Smooth, soft and snake-like",
  },
  { id: 5, title: "Soft blobs", description: "Soft pieces with clear edges" },
  {
    id: 6,
    title: "Mushy business",
    description: "Fluffy pieces, ragged edges",
  },
  { id: 7, title: "Liquid situation", description: "Watery, no solid pieces" },
] as const;

export const zoneSchema = z.string().refine((value) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, "Choose a valid timezone.");
export const entrySchema = z
  .object({
    id: z.uuid(),
    occurred_at: z.iso.datetime({ offset: true }),
    timezone: zoneSchema,
    title: z.string().trim().max(80).default(""),
    comment: z.string().trim().max(1000).default(""),
    types: z
      .array(z.number().int().min(1).max(7))
      .max(7)
      .refine(
        (values) => new Set(values).size === values.length,
        "Choose each type only once.",
      ),
    rating: z.number().int().min(0).max(5),
    blood: z.boolean(),
    perfect: z.boolean(),
    tryhard: z.boolean().default(false),
    fake: z.boolean(),
    terrible_smell: z.boolean(),
    visibility: z.enum(["circle", "private"]),
    location_shared: z.boolean().optional(),
    location: z.string().trim().max(160).nullable(),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
    photo_path: z.string().max(240).nullable(),
  })
  .superRefine((entry, ctx) => {
    if (!entry.fake && entry.types.length === 0)
      ctx.addIssue({
        code: "custom",
        message: "Pick at least one Bristol type before saving.",
        path: ["types"],
      });
    if (new Date(entry.occurred_at).getTime() > Date.now() + 60_000)
      ctx.addIssue({
        code: "custom",
        message: "An entry cannot be in the future.",
        path: ["occurred_at"],
      });
  });

export type EntryInput = z.infer<typeof entrySchema>;
export type Entry = EntryInput & {
  user_id: string;
  created_at: string;
  local_date: string;
};
export type Profile = {
  id: string;
  display_name: string;
  timezone: string;
  push_enabled: boolean;
  push_fake_enabled?: boolean;
  avatar_color: string;
};
export type Friend = Profile & { notify: boolean };
export type Page =
  | "log"
  | "feed"
  | "stats"
  | "recaps"
  | "wrapped"
  | "circle"
  | "settings";

export function normalizeEntry(raw: EntryInput): EntryInput {
  return raw.fake
    ? {
        ...raw,
        types: [],
        rating: 0,
        blood: false,
        perfect: false,
        tryhard: false,
        terrible_smell: false,
        location_shared: false,
        location: null,
        latitude: null,
        longitude: null,
        photo_path: null,
        title: "",
        comment: "",
      }
    : { ...raw, types: [...raw.types].sort((a, b) => a - b) };
}
export const browserZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
export function localDate(iso: string, zone: string) {
  return Temporal.Instant.from(iso)
    .toZonedDateTimeISO(zone)
    .toPlainDate()
    .toString();
}
export function localInput(iso: string, zone: string) {
  return Temporal.Instant.from(iso)
    .toZonedDateTimeISO(zone)
    .toPlainDateTime()
    .toString({ smallestUnit: "minute" });
}
export function toInstant(
  value: string,
  zone: string,
  ambiguity: "reject" | "earlier" | "later" = "reject",
) {
  try {
    return Temporal.PlainDateTime.from(value)
      .toZonedDateTime(zone, { disambiguation: ambiguity })
      .toInstant()
      .toString();
  } catch {
    throw new Error(
      "This time is skipped or occurs twice because of daylight saving. Pick another time, or choose the first/second occurrence.",
    );
  }
}
export function displayDate(
  iso: string,
  zone = browserZone(),
  options: Intl.DateTimeFormatOptions = {},
) {
  return new Intl.DateTimeFormat(getLocale(), {
    timeZone: zone,
    ...options,
  }).format(new Date(iso));
}
export function relativeTime(iso: string) {
  const mins = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 60_000),
  );
  if (mins < 1) return t("Just now");
  if (mins < 60) return tx("{0}m ago", [mins]);
  if (mins < 1440) return tx("{0}h ago", [Math.floor(mins / 60)]);
  if (mins < 2880) return t("Yesterday");
  return tx("{0}d ago", [Math.floor(mins / 1440)]);
}
export function statsFor(entries: Entry[], zone: string) {
  const real = entries.filter((e) => !e.fake);
  const counts = Array.from(
    { length: 7 },
    (_, i) => real.filter((e) => e.types.includes(i + 1)).length,
  );
  const days = new Set(real.map((e) => localDate(e.occurred_at, zone)));
  let streak = 0;
  let day = Temporal.Now.plainDateISO(zone);
  if (!days.has(day.toString())) day = day.subtract({ days: 1 });
  while (days.has(day.toString())) {
    streak++;
    day = day.subtract({ days: 1 });
  }
  const hours = Array.from(
    { length: 24 },
    (_, i) =>
      real.filter(
        (e) =>
          Temporal.Instant.from(e.occurred_at).toZonedDateTimeISO(zone).hour ===
          i,
      ).length,
  );
  return {
    total: real.length,
    fake: entries.length - real.length,
    average: real.length
      ? real.reduce((n, e) => n + e.rating, 0) / real.length
      : 0,
    perfect: real.filter((e) => e.perfect).length,
    tryhard: real.filter((e) => e.tryhard).length,
    blood: real.filter((e) => e.blood).length,
    smell: real.filter((e) => e.terrible_smell).length,
    counts,
    hours,
    streak,
    topType: real.length ? counts.indexOf(Math.max(...counts)) + 1 : null,
    topHour: real.length ? hours.indexOf(Math.max(...hours)) : null,
  };
}
export function yearEntries(entries: Entry[], year: number, zone: string) {
  return entries.filter(
    (e) =>
      Temporal.Instant.from(e.occurred_at).toZonedDateTimeISO(zone).year ===
      year,
  );
}
export function weekCounts(entries: Entry[], zone: string, weekStart?: string) {
  const start = weekStart
    ? Temporal.PlainDate.from(weekStart)
    : Temporal.Now.plainDateISO(zone).subtract({ days: 6 });
  return Array.from({ length: 7 }, (_, i) => {
    const date = start.add({ days: i });
    return {
      date: date.toString(),
      label: date.toLocaleString(getLocale(), { weekday: "short" }).slice(0, 1),
      count: entries.filter(
        (e) => !e.fake && localDate(e.occurred_at, zone) === date.toString(),
      ).length,
    };
  });
}
