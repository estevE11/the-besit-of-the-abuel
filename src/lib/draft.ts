import { z } from "zod";
import { zoneSchema } from "./model";

export const DRAFT_KEY_PREFIX = "daily-dump-log-draft-v1:";

export const logDraftSchema = z.object({
  id: z.string().min(1),
  date: z.string().min(1),
  dateEdited: z.boolean(),
  zone: zoneSchema,
  ambiguity: z.enum(["reject", "earlier", "later"]),
  types: z.array(z.number().int().min(1).max(7)).max(7),
  rating: z.number().int().min(0).max(5),
  title: z.string().max(80),
  comment: z.string().max(1000),
  blood: z.boolean(),
  perfect: z.boolean(),
  tryhard: z.boolean().default(false),
  fake: z.boolean(),
  smell: z.boolean(),
  locationEnabled: z.boolean(),
  location: z.string().max(160),
  coords: z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    })
    .nullable(),
  visibility: z.enum(["circle", "private"]),
});

export type LogDraft = z.infer<typeof logDraftSchema>;

export function draftKey(profileId: string): string {
  return `${DRAFT_KEY_PREFIX}${profileId}`;
}

export function isDraftPristine(draft: LogDraft): boolean {
  return (
    !draft.dateEdited &&
    draft.ambiguity === "reject" &&
    draft.types.length === 0 &&
    draft.rating === 0 &&
    draft.title === "" &&
    draft.comment === "" &&
    !draft.blood &&
    !draft.perfect &&
    !draft.tryhard &&
    !draft.fake &&
    !draft.smell &&
    draft.locationEnabled &&
    draft.location === "" &&
    draft.visibility === "circle"
  );
}

function defaultStorage(): Storage | undefined {
  try {
    return typeof sessionStorage !== "undefined" ? sessionStorage : undefined;
  } catch {
    return undefined;
  }
}

export function loadDraft(
  profileId: string,
  storage: Pick<Storage, "getItem"> | undefined = defaultStorage(),
): LogDraft | null {
  if (!profileId || !storage) return null;
  try {
    const raw = storage.getItem(draftKey(profileId));
    if (!raw) return null;
    const parsed = logDraftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveDraft(
  profileId: string,
  draft: LogDraft,
  storage: Pick<Storage, "setItem"> | undefined = defaultStorage(),
): void {
  if (!profileId || !storage) return;
  try {
    storage.setItem(draftKey(profileId), JSON.stringify(draft));
  } catch {
    // Ignore storage quota or privacy-mode errors so logging still works.
  }
}

export function clearDraft(
  profileId: string,
  storage: Pick<Storage, "removeItem"> | undefined = defaultStorage(),
): void {
  if (!profileId || !storage) return;
  try {
    storage.removeItem(draftKey(profileId));
  } catch {
    // Ignore storage errors.
  }
}
