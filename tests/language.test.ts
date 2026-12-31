import { afterEach, describe, expect, it } from "vitest";
import {
  initialLanguage,
  setLanguage,
  t,
  tx,
  getLocale,
  formatNumber,
} from "../src/lib/language";
import { spanish } from "../src/lib/es";
import {
  displayDate,
  localDate,
  toInstant,
  weekCounts,
} from "../src/lib/model";
import { pushCopy } from "../src/lib/push-copy";

afterEach(() => setLanguage("en"));
describe("language preference", () => {
  it("detects Spanish dialects and respects an explicit English preference", () => {
    expect(initialLanguage(null, ["es-MX", "en-US"])).toBe("es");
    expect(initialLanguage(null, ["es-ES"])).toBe("es");
    expect(initialLanguage("en", ["es-ES"])).toBe("en");
    expect(initialLanguage("es", ["en-GB"])).toBe("es");
    expect(initialLanguage("invalid", ["fr-FR"])).toBe("en");
  });
  it("translates messages without translating user data or losing spacing", () => {
    setLanguage("es");
    expect(t("Blood")).toBe("Sangre");
    expect(t(" Type ")).toBe(" Tipo ");
    expect(t("An unrecognized user-authored title")).toBe(
      "An unrecognized user-authored title",
    );
    expect(tx("{0}’s year in relief.", ["Alex {1}"])).toBe(
      "El año de Alex {1}, sin filtros.",
    );
    expect(tx("{0} type selected", [1])).toBe("1 tipo seleccionado");
    expect(tx("{0} types selected", [2])).toBe("2 tipos seleccionados");
    setLanguage("en");
    expect(t("Blood")).toBe("Blood");
  });
  it("keeps interpolation placeholders intact in every translation", () => {
    for (const [en, es] of Object.entries(spanish)) {
      expect([...en.matchAll(/\{\d+\}/g)].map((m) => m[0]).sort(), en).toEqual(
        [...es.matchAll(/\{\d+\}/g)].map((m) => m[0]).sort(),
      );
    }
  });
});
describe("localized dates, numbers and push", () => {
  it("changes display language without changing timestamps or Chicago dates", () => {
    const instant = toInstant("2025-01-01T04:30", "UTC");
    setLanguage("es");
    expect(getLocale()).toBe("es-ES");
    expect(displayDate(instant, "America/Chicago", { dateStyle: "long" })).toBe(
      "31 de diciembre de 2024",
    );
    expect(localDate(instant, "America/Chicago")).toBe("2024-12-31");
    expect(formatNumber(4.5, 1)).toBe("4,5");
    setLanguage("en");
    expect(displayDate(instant, "America/Chicago", { dateStyle: "long" })).toBe(
      "31 December 2024",
    );
    expect(formatNumber(4.5, 1)).toBe("4.5");
  });
  it("localizes weekday labels", () => {
    setLanguage("es");
    expect(new Set(weekCounts([], "UTC").map((d) => d.label))).toEqual(
      new Set(["l", "m", "j", "v", "s", "d"]),
    );
  });
  it("chooses each recipient device's notification language with a safe fallback", () => {
    expect(pushCopy("es").title).toBe("Tu círculo");
    expect(pushCopy("en").title).toBe("Circle update");
    expect(pushCopy(null)).toEqual(pushCopy("en"));
    expect(pushCopy("es").body).not.toContain("photo");
  });
});
