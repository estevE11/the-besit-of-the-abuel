import { describe, it, expect } from "vitest";
import {
  entrySchema,
  normalizeEntry,
  statsFor,
  type Entry,
  type EntryInput,
} from "../src/lib/model";
import { entryPushCopy } from "../src/lib/push-copy";
import {
  DRAFT_KEY_PREFIX,
  clearDraft,
  draftKey,
  isDraftPristine,
  loadDraft,
  saveDraft,
  type LogDraft,
} from "../src/lib/draft";

const baseInput: EntryInput = {
  id: "8f810bc2-e15f-4ac7-a78c-1d857d078e3c",
  occurred_at: "2025-01-01T04:30:00Z",
  timezone: "America/Chicago",
  title: "Morning grind",
  comment: "Took determination",
  types: [4],
  rating: 4,
  blood: false,
  perfect: false,
  tryhard: true,
  fake: false,
  terrible_smell: false,
  visibility: "circle",
  location: "Home",
  latitude: 42,
  longitude: -87,
  photo_path: null,
};

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

describe("tryhard flag", () => {
  it("defaults tryhard to false when omitted in schema input", () => {
    const { tryhard: _omit, ...withoutTryhard } = baseInput;
    const parsed = entrySchema.parse(withoutTryhard);
    expect(parsed.tryhard).toBe(false);
  });

  it("preserves tryhard on real entries and clears it on fake entries", () => {
    expect(normalizeEntry(baseInput).tryhard).toBe(true);
    expect(normalizeEntry({ ...baseInput, fake: true }).tryhard).toBe(false);
  });

  it("counts tryhard only on non-fake entries in statsFor", () => {
    const realTryhard: Entry = {
      ...baseInput,
      user_id: "u1",
      created_at: baseInput.occurred_at,
      local_date: "2024-12-31",
    };
    const fakeWithFlag: Entry = {
      ...realTryhard,
      id: "1f810bc2-e15f-4ac7-a78c-1d857d078e3c",
      fake: true,
      tryhard: true,
    };
    const regular: Entry = {
      ...realTryhard,
      id: "2f810bc2-e15f-4ac7-a78c-1d857d078e3c",
      tryhard: false,
    };
    expect(statsFor([realTryhard, fakeWithFlag, regular], "UTC").tryhard).toBe(
      1,
    );
  });

  it("formats tryhard push copy in EN and ES without changing non-tryhard entries", () => {
    const normal = { id: "entry-1", name: "Alex" };
    expect(entryPushCopy("en", { ...normal, tryhard: false })).toEqual(
      entryPushCopy("en", normal),
    );
    const enTryhard = entryPushCopy("en", { ...normal, tryhard: true });
    expect(enTryhard.title).toBe("Tryhard mode");
    expect(enTryhard.body).toMatch(/^Alex.*(tryhard|effort|fought)/i);

    const esTryhard = entryPushCopy("es", { ...normal, tryhard: true });
    expect(esTryhard.title).toBe("Esfuerzo épico");
    expect(esTryhard.body).toMatch(/^Alex.*(todo|esfuerzo|luchó)/i);

    const combined = entryPushCopy("en", {
      ...normal,
      perfect: true,
      tryhard: true,
    });
    expect(combined.title).toBe("Perfect!");
    expect(combined.body).toContain("tryhard");
  });
});

describe("LogForm draft persistence helper", () => {
  const sampleDraft: LogDraft = {
    id: "draft-1",
    date: "2026-12-30T10:15",
    dateEdited: false,
    zone: "America/Chicago",
    ambiguity: "reject",
    types: [],
    rating: 0,
    title: "",
    comment: "",
    blood: false,
    perfect: false,
    tryhard: false,
    fake: false,
    smell: false,
    locationEnabled: true,
    location: "",
    coords: null,
    visibility: "circle",
  };

  it("keys drafts by profile id and detects pristine state", () => {
    expect(draftKey("demo-you")).toBe(`${DRAFT_KEY_PREFIX}demo-you`);
    expect(isDraftPristine(sampleDraft)).toBe(true);
    expect(isDraftPristine({ ...sampleDraft, tryhard: true })).toBe(false);
    expect(isDraftPristine({ ...sampleDraft, title: "Hello" })).toBe(false);
    expect(isDraftPristine({ ...sampleDraft, visibility: "private" })).toBe(
      false,
    );
  });

  it("saves, restores, defaults missing tryhard, and clears drafts", () => {
    const storage = memoryStorage();
    const filled: LogDraft = {
      ...sampleDraft,
      title: "Work in progress",
      types: [3, 4],
      rating: 5,
      tryhard: true,
      coords: { latitude: 41.38, longitude: 2.17 },
    };
    saveDraft("u-1", filled, storage);
    expect(loadDraft("u-1", storage)).toEqual(filled);
    expect(loadDraft("u-2", storage)).toBeNull();

    const { tryhard: _missing, ...legacy } = filled;
    storage.setItem(draftKey("u-legacy"), JSON.stringify(legacy));
    expect(loadDraft("u-legacy", storage)?.tryhard).toBe(false);

    clearDraft("u-1", storage);
    expect(loadDraft("u-1", storage)).toBeNull();
  });

  it("returns null on corrupt JSON or invalid timezone and ignores throwing storage", () => {
    const storage = memoryStorage();
    storage.setItem(draftKey("bad"), "{not-json");
    expect(loadDraft("bad", storage)).toBeNull();

    storage.setItem(
      draftKey("bad-zone"),
      JSON.stringify({ ...sampleDraft, zone: "Mars/Olympus" }),
    );
    expect(loadDraft("bad-zone", storage)).toBeNull();

    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(loadDraft("u-1", broken)).toBeNull();
    expect(() => saveDraft("u-1", sampleDraft, broken)).not.toThrow();
    expect(() => clearDraft("u-1", broken)).not.toThrow();
  });
});
