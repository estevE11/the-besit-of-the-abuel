import { test, expect } from "./fixtures";
test.use({ locale: "en-GB", timezoneId: "America/Chicago" });

test("browses complete local weeks across the year boundary and preserves feed filters", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2027-01-04T05:00:00Z") });
  await page.addInitScript(() => {
    const base = {
      user_id: "demo-you",
      created_at: "2027-01-03T20:00:00Z",
      local_date: "2027-01-03",
      timezone: "UTC",
      comment: "",
      types: [4],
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
        {
          ...base,
          id: "current",
          title: "Current log",
          occurred_at: "2027-01-03T20:00:00Z",
        },
        {
          ...base,
          id: "friend-current",
          user_id: "demo-sam",
          title: "Friend current",
          occurred_at: "2026-12-28T06:00:00Z",
        },
        {
          ...base,
          id: "previous",
          title: "Previous log",
          perfect: true,
          occurred_at: "2026-12-28T05:59:59Z",
        },
        {
          ...base,
          id: "previous-fake",
          title: "",
          fake: true,
          occurred_at: "2026-12-24T10:00:00Z",
        },
        {
          ...base,
          id: "older",
          title: "Older log",
          occurred_at: "2026-12-21T05:59:59Z",
        },
        {
          ...base,
          id: "future",
          title: "Future week",
          occurred_at: "2027-01-04T06:00:00Z",
        },
      ]),
    );
  });
  await page.goto("/?page=feed");
  const nav = page.getByRole("group", { name: "Feed week", exact: true });
  const next = nav.getByRole("button", { name: "Next week", exact: true });
  const previous = nav.getByRole("button", {
    name: "Previous week",
    exact: true,
  });
  const weekly = page.getByRole("region", {
    name: "Your weekly summary",
    exact: true,
  });
  await expect(nav).toContainText("This week");
  await expect(next).toBeDisabled();
  await expect(page.locator("article.feed-entry")).toHaveCount(2);
  await expect(page.locator('[data-entry-id="friend-current"]')).toBeVisible();
  await expect(page.locator('[data-entry-id="future"]')).toHaveCount(0);
  await expect(weekly.locator(".weekly-total")).toContainText("1");
  await previous.click();
  await expect(nav.locator(".feed-week-label")).toHaveText(/21\s*–\s*27 Dec 2026/);
  await expect(next).toBeEnabled();
  await expect(page.locator("article.feed-entry")).toHaveCount(2);
  await expect(page.locator('[data-entry-id="previous"]')).toBeVisible();
  await expect(weekly.locator(".week-column.today")).toHaveCount(0);
  await expect(weekly.locator(".week-count").last()).toHaveText("1");
  await page
    .getByRole("button", { name: "Perfect poops", exact: true })
    .click();
  await expect(page.locator("article.feed-entry")).toHaveCount(1);
  await next.click();
  await expect(page.locator("article.feed-entry")).toHaveCount(0);
  await page
    .getByRole("button", { name: "All the action", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Filter by friend", exact: true })
    .selectOption("demo-sam");
  await expect(page.locator("article.feed-entry")).toHaveCount(1);
  await previous.click();
  await expect(page.locator("article.feed-entry")).toHaveCount(0);
  await previous.click();
  await expect(nav.locator(".feed-week-label")).toHaveText(/14\s*–\s*20 Dec 2026/);
  await page
    .getByRole("combobox", { name: "Filter by friend", exact: true })
    .selectOption("all");
  await expect(page.locator('[data-entry-id="older"]')).toBeVisible();
  await page
    .getByRole("combobox", { name: "App language", exact: true })
    .first()
    .selectOption("es");
  await page.setViewportSize({ width: 320, height: 780 });
  await page
    .getByRole("button", { name: "Semana siguiente", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Semana siguiente", exact: true })
    .click();
  await expect(
    page.getByRole("group", { name: "Semana de la actividad", exact: true }),
  ).toContainText("Esta semana");
  await expect(
    page.getByRole("button", { name: "Semana siguiente", exact: true }),
  ).toBeDisabled();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
