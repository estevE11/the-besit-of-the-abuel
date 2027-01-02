import { test, expect } from "./fixtures";
test.use({ locale: "en-GB", timezoneId: "UTC" });

test("the 24-hour wheel follows person, period and timezone, and supports touch and keyboard", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2027-01-02T18:00:00Z") });
  await page.addInitScript(() => {
    const base = {
      user_id: "demo-you",
      created_at: "2027-01-02T06:15:00Z",
      local_date: "2027-01-02",
      timezone: "UTC",
      title: "",
      comment: "",
      types: [3, 4],
      rating: 4,
      blood: false,
      perfect: false,
      tryhard: false,
      fake: false,
      terrible_smell: false,
      visibility: "circle",
      location: null,
      latitude: null,
      longitude: null,
      photo_path: null,
    };
    localStorage.setItem(
      "daily-dump-demo-v1",
      JSON.stringify([
        { ...base, id: "a", occurred_at: "2027-01-02T06:15:00Z" },
        { ...base, id: "b", occurred_at: "2027-01-02T06:45:00Z" },
        { ...base, id: "c", occurred_at: "2026-12-01T23:15:00Z" },
        {
          ...base,
          id: "d",
          user_id: "demo-sam",
          occurred_at: "2027-01-02T07:15:00Z",
        },
        {
          ...base,
          id: "e",
          user_id: "demo-sam",
          occurred_at: "2027-01-02T07:45:00Z",
        },
        {
          ...base,
          id: "f",
          user_id: "demo-sam",
          occurred_at: "2027-01-02T07:50:00Z",
          fake: true,
        },
      ]),
    );
  });
  await page.goto("/?page=stats");
  const wheel = page.getByRole("region", {
    name: "Shits by hour",
    exact: true,
  });
  await expect(wheel.getByRole("button")).toHaveCount(24);
  await expect(wheel.locator('[data-hour="6"]')).toHaveAttribute(
    "data-count",
    "2",
  );
  await expect(wheel.locator('[data-hour="23"]')).toHaveAttribute(
    "data-count",
    "0",
  );
  await page.getByRole("button", { name: "All time", exact: true }).click();
  await expect(wheel.locator('[data-hour="23"]')).toHaveAttribute(
    "data-count",
    "1",
  );
  await page
    .getByRole("combobox", { name: "Whose stats", exact: true })
    .selectOption("demo-sam");
  await expect(wheel).toContainText("America/Chicago");
  const one = wheel.getByRole("button", {
    name: "01:00–02:00: 2 shits",
    exact: true,
  });
  await expect(one).toHaveAttribute("aria-pressed", "true");
  await wheel.locator('[data-hour="17"]').click();
  await expect(wheel.locator(".hour-wheel-range")).toHaveText("17:00–18:00");
  await expect(wheel.locator(".hour-wheel-summary strong")).toHaveText("0");
  await one.focus();
  await page.keyboard.press("Enter");
  await expect(wheel.locator(".hour-wheel-summary strong")).toHaveText("2");
  await page
    .getByRole("combobox", { name: "App language", exact: true })
    .first()
    .selectOption("es");
  const spanish = page.getByRole("region", {
    name: "Cagadas por hora",
    exact: true,
  });
  await expect(spanish).toContainText("2 cagadas en esta selección");
  await page.setViewportSize({ width: 320, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  const box = (await spanish.locator("svg.hour-wheel").boundingBox())!;
  expect(box.width).toBeCloseTo(box.height, 0);
  await page
    .getByRole("button", { name: "Últimos 7 días", exact: true })
    .click();
  await page
    .getByRole("combobox", {
      name: "De quién son las estadísticas",
      exact: true,
    })
    .selectOption("demo-robin");
  await expect(spanish).toContainText(
    "Todavía no hay cagadas en esta selección.",
  );
});
