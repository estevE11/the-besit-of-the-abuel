import { test, expect } from "./fixtures";

test.use({ locale: "en-GB" });

test("opens on Feed and keeps Circle only in the left menu", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("data-page", "feed");
  const bottom = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(bottom.getByRole("button")).toHaveText([
    "Feed",
    "",
    "Stats",
  ]);
  await expect(
    bottom.getByRole("button", { name: "Feed", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(bottom.getByRole("button", { name: /Circle/ })).toHaveCount(0);
  await page
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  const side = page.getByRole("navigation", { name: "Main navigation" });
  await expect(side.getByRole("button").nth(0)).toHaveText("Feed");
  await expect(side.getByRole("button").nth(1)).toHaveText("Log a shit");
  await expect(side.getByRole("button").nth(2)).toHaveText("Stats");
  await side.getByRole("button", { name: /Your circle/ }).click();
  await expect(
    page.getByRole("heading", { name: /Your kind of regulars/ }),
  ).toBeVisible();
  await expect(bottom.getByRole("button")).toHaveCount(3);
  await bottom.getByRole("button", { name: "Log a shit", exact: true }).click();
  await expect(
    page.getByRole("form", { name: "Log a shit", exact: true }),
  ).toBeVisible();
});

test("Feed stacks personal totals, personal week, then activity without a banner", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?page=log");
  await page
    .getByRole("button", { name: "Choose Bristol types", exact: true })
    .click();
  await page.getByRole("button", { name: /^Type 4:/ }).click();
  await page
    .getByRole("button", { name: "That’s my shit", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Log this shit", exact: true })
    .click();
  await expect(page.getByRole("status")).toBeVisible();
  const expected = await page.evaluate(() => {
    const records = JSON.parse(localStorage.getItem("daily-dump-demo-v1")!) as {
      user_id: string;
      fake: boolean;
      occurred_at: string;
    }[];
    const own = records.filter(
      (record) => record.user_id === "demo-you" && !record.fake,
    );
    const start = new Date();
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    start.setHours(0, 0, 0, 0);
    return {
      total: own.length,
      weekly: own.filter((record) => new Date(record.occurred_at) >= start)
        .length,
    };
  });
  await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("button", { name: "Feed", exact: true })
    .click();
  const overview = page.getByRole("region", {
    name: "Your personal summary",
    exact: true,
  });
  const week = page.getByRole("region", {
    name: "Your weekly summary",
    exact: true,
  });
  await expect(overview.locator(".summary-stat-value").first()).toHaveText(
    String(expected.total),
  );
  await expect(week.locator(".weekly-total")).toContainText(
    String(expected.weekly),
  );
  const cells = await overview.locator(".summary-stat").all();
  expect(cells).toHaveLength(4);
  const first = await cells[0].boundingBox();
  for (const cell of cells)
    expect((await cell.boundingBox())!.y).toBeCloseTo(first!.y, 0);
  const overviewBox = await overview.boundingBox();
  const weekBox = await week.boundingBox();
  const toolbarBox = await page.locator(".feed-toolbar").boundingBox();
  expect(overviewBox!.y + overviewBox!.height).toBeLessThan(weekBox!.y);
  expect(weekBox!.y + weekBox!.height).toBeLessThan(toolbarBox!.y);
  await expect(page.locator(".feed-view .view-title")).toHaveCount(0);
  await expect(page.locator(".welcome-hero")).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "Filter by friend" })
    .selectOption("demo-sam");
  await expect(overview.locator(".summary-stat-value").first()).toHaveText(
    String(expected.total),
  );
  await expect(week.locator(".weekly-total")).toContainText(
    String(expected.weekly),
  );
});

test("logging uses the content width with no summaries or promotional panels", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/?page=log");
  const form = page.getByRole("form", { name: "Log a shit", exact: true });
  await expect(form).toBeVisible();
  for (const selector of [
    ".right-column",
    ".stat-strip",
    ".weekly-card",
    ".wrapped-teaser",
    ".welcome-hero",
    ".site-footer",
  ])
    await expect(page.locator(`main ${selector}`)).toHaveCount(0);
  const mainWidth = await page.locator("main").evaluate((element) => {
    const style = getComputedStyle(element);
    return (
      element.getBoundingClientRect().width -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight)
    );
  });
  expect((await form.boundingBox())!.width).toBeCloseTo(mainWidth, 0);
});
