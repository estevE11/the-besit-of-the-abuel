import { test, expect } from "./fixtures";
test.use({ locale: "en-GB" });
async function chooseType(page: import("@playwright/test").Page) {
  await page
    .getByRole("button", { name: "Choose Bristol types", exact: true })
    .click();
  await page.getByRole("button", { name: /^Type 4:/ }).click();
  await page
    .getByRole("button", { name: "That’s my shit", exact: true })
    .click();
}
test("form shows a real current-location map and saves fresh GPS on submit", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 41.38, longitude: 2.17 });
  await page.goto("/?page=log");
  const map = page.getByLabel("Current location map", { exact: true });
  await expect(map.locator(".besit-map-pin")).toHaveCount(1);
  await expect(page.locator(".sketch-map-art")).toHaveCount(0);
  await chooseType(page);
  await context.setGeolocation({ latitude: 41.4, longitude: 2.19 });
  await page
    .getByRole("button", { name: "Log this shit", exact: true })
    .click();
  await expect(page.getByRole("status")).toBeVisible();
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("daily-dump-demo-v1")!)[0],
  );
  expect(saved.latitude).toBe(41.4);
  expect(saved.longitude).toBe(2.19);
  expect(saved.location_shared).toBe(true);
});
test("denied GPS still saves, and turning location off skips capture", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "geolocation", {
      value: {
        getCurrentPosition: (_ok: unknown, fail: (error: unknown) => void) =>
          fail({ code: 1 }),
      },
    }),
  );
  await page.goto("/?page=log");
  await chooseType(page);
  await page
    .getByRole("button", { name: "Log this shit", exact: true })
    .click();
  await expect(
    page.getByText(
      "Saved without GPS. Allow location access in your browser to add pins next time.",
    ),
  ).toBeVisible();
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("daily-dump-demo-v1")!)[0],
  );
  expect(saved.latitude).toBeNull();
  expect(saved.location_shared).toBe(false);
  await expect(
    page.getByRole("switch", { name: "Add a location", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await page
    .getByRole("switch", { name: "Add a location", exact: true })
    .click();
  await expect(
    page.getByLabel("Current location map", { exact: true }),
  ).toHaveCount(0);
});
test("repeat visits count together, separate homes split, and zooming out merges counts", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const base = {
      user_id: "demo-you",
      occurred_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      local_date: "2026-12-30",
      timezone: "Europe/Madrid",
      title: "",
      comment: "",
      types: [4],
      rating: 4,
      blood: false,
      perfect: false,
      fake: false,
      terrible_smell: false,
      visibility: "circle",
      location: null,
      photo_path: null,
    };
    localStorage.setItem(
      "daily-dump-demo-v1",
      JSON.stringify([
        { ...base, id: "a", latitude: 41.38, longitude: 2.17 },
        { ...base, id: "b", latitude: 41.3801, longitude: 2.1701 },
        { ...base, id: "c", latitude: 41.39, longitude: 2.18 },
        { ...base, id: "d", latitude: null, longitude: null },
        { ...base, id: "e", fake: true, latitude: 41.38, longitude: 2.17 },
        {
          ...base,
          id: "f",
          user_id: "demo-sam",
          latitude: 41.8781,
          longitude: -87.6298,
        },
      ]),
    );
  });
  await page.goto("/?page=stats");
  const section = page.getByRole("region", {
    name: "Where it happened",
    exact: true,
  });
  await expect(
    section.getByText("3 mapped logs", { exact: true }),
  ).toBeVisible();
  const pins = section.locator(".besit-map-pin");
  await expect(pins).toHaveCount(2);
  expect((await pins.allTextContents()).sort()).toEqual(["1", "2"]);
  for (let i = 0; i < 5; i++)
    await section
      .getByRole("button", { name: "Zoom out", exact: true })
      .click();
  await expect(pins).toHaveCount(1);
  await expect(pins).toHaveText(["3"]);
  await pins.first().click();
  await expect(pins).toHaveCount(2);
  await page
    .getByRole("combobox", { name: "Whose stats" })
    .selectOption("demo-sam");
  await expect(
    section.getByText("1 mapped logs", { exact: true }),
  ).toBeVisible();
  await expect(pins).toHaveText(["1"]);
});
