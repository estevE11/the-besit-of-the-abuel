import { describe, it, expect } from "vitest";
import { entryPushCopy, receivesEntryPush } from "../src/lib/push-copy";
import { isUnusualPlace } from "../src/lib/unusual-place";
const base = { id: "entry-1", name: "Andrew" };
describe("personalized notification copy", () => {
  it("puts the camera first only for a real attachment", () => {
    expect(
      entryPushCopy("en", { ...base, hasPhoto: true, perfect: true }).title,
    ).toBe("📷 Perfect!");
    expect(entryPushCopy("en", { ...base, perfect: true }).title).toBe(
      "Perfect!",
    );
    expect(
      entryPushCopy("en", { ...base, hasPhoto: true, fake: true }).title,
    ).not.toContain("📷");
  });
  it("handles perfect, blood, named, smell and new-place logs in both languages", () => {
    expect(entryPushCopy("en", { ...base, perfect: true }).body).toMatch(
      /perfect|flawless/,
    );
    expect(entryPushCopy("es", { ...base, blood: true }).body).toMatch(
      /sangriento|sangre/,
    );
    expect(entryPushCopy("en", { ...base, title: "Alberto" }).body).toContain(
      "Alberto",
    );
    expect(entryPushCopy("es", { ...base, title: "Alberto" }).body).toContain(
      "Alberto",
    );
    expect(entryPushCopy("en", { ...base, terrible_smell: true }).body).toMatch(
      /smell|bathroom|fragrant/,
    );
    expect(entryPushCopy("en", { ...base, unusualPlace: true }).body).toMatch(
      /new|usual/,
    );
    expect(entryPushCopy("es", { ...base, unusualPlace: true }).body).toMatch(
      /nuevo|habitual/,
    );
  });
  it("combines named, perfect, blood, smell and unusual-place context without losing the camera", () => {
    const copy = entryPushCopy("en", {
      ...base,
      title: "Alberto",
      perfect: true,
      blood: true,
      terrible_smell: true,
      unusualPlace: true,
      hasPhoto: true,
    });
    expect(copy.title).toBe("📷 Bloody business");
    expect(copy.body).toMatch(/^Andrew.*blood/);
    expect(copy.body).toContain("Alberto");
    expect(copy.body).toContain("perfect");
    expect(copy.body).toContain("territory");
    expect(copy.body).toContain("smell");
  });
  it("has reproducible variation across logs and strips control characters", () => {
    const copies = Array.from(
      { length: 12 },
      (_, i) => entryPushCopy("en", { ...base, id: String(i) }).body,
    );
    expect(new Set(copies).size).toBe(3);
    expect(entryPushCopy("en", base)).toEqual(entryPushCopy("en", base));
    expect(entryPushCopy("fr", base)).toEqual(entryPushCopy("en", base));
    expect(
      entryPushCopy("en", { ...base, name: "Andrew\n\u202e" }).body,
    ).not.toMatch(/[\n\u202e]/);
  });
  it("keeps every category title short, with full long names in the body", () => {
    const name = "A".repeat(40),
      title = "B".repeat(80);
    for (const language of ["en", "es"]) {
      for (const flags of [
        {},
        { fake: true },
        { blood: true },
        { perfect: true },
        { title },
        { unusualPlace: true },
        { terrible_smell: true },
      ]) {
        for (const hasPhoto of [false, true]) {
          const copy = entryPushCopy(language, {
            id: "long",
            name,
            hasPhoto,
            ...flags,
          });
          expect(
            copy.title.replace(/^📷 /, "").split(/\s+/).length,
          ).toBeLessThanOrEqual(2);
          expect(Array.from(copy.title).length).toBeLessThanOrEqual(20);
          expect(copy.title).not.toContain(name);
          expect(
            copy.body.startsWith(name) || copy.body.startsWith(`¡${name}`),
          ).toBe(true);
        }
      }
      const named = entryPushCopy(language, { id: "long", name, title });
      expect(named.body).toContain(title);
      expect(named.title).not.toContain(title);
    }
  });
  it("requires recipient opt-in for fakes and respects the global toggle", () => {
    expect(receivesEntryPush({ push_enabled: true }, true)).toBe(false);
    expect(
      receivesEntryPush({ push_enabled: true, push_fake_enabled: true }, true),
    ).toBe(true);
    expect(
      receivesEntryPush({ push_enabled: false, push_fake_enabled: true }, true),
    ).toBe(false);
    expect(
      receivesEntryPush(
        { push_enabled: true, push_fake_enabled: false },
        false,
      ),
    ).toBe(true);
  });
});
describe("unusual-place inference", () => {
  const home = { latitude: 41.38, longitude: 2.17 };
  const far = { latitude: 41.42, longitude: 2.2 };
  it("needs enough history and a dominant usual area", () => {
    expect(isUnusualPlace(far, [])).toBe(false);
    expect(isUnusualPlace(far, [home, home])).toBe(false);
    expect(isUnusualPlace(far, [home, home, home])).toBe(true);
    expect(isUnusualPlace(home, [home, home, home])).toBe(false);
    expect(
      isUnusualPlace({ latitude: 41.3801, longitude: 2.1701 }, [
        home,
        home,
        home,
      ]),
    ).toBe(false);
  });
  it("does not call an already-regular office new territory", () => {
    expect(isUnusualPlace(far, [home, home, home, far, far])).toBe(false);
    expect(
      isUnusualPlace({ latitude: 41.46, longitude: 2.25 }, [
        home,
        home,
        home,
        far,
        far,
      ]),
    ).toBe(true);
    expect(
      isUnusualPlace({ latitude: null, longitude: null }, [home, home, home]),
    ).toBe(false);
  });
});
