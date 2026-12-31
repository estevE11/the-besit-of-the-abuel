import { test, expect } from "./fixtures";

test.use({ locale: "en-GB" });

test("navigates to Recaps via URL, sidebar index 5, and Stats shortcut", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/?page=recaps");
  await expect(page.locator("main")).toHaveAttribute("data-page", "recaps");
  await expect(
    page.getByRole("heading", { name: /Your recaps/ }),
  ).toBeVisible();

  const side = page.getByRole("navigation", { name: "Main navigation" });
  await expect(side.getByRole("button").nth(0)).toHaveText("Feed");
  await expect(side.getByRole("button").nth(1)).toHaveText("Log a shit");
  await expect(side.getByRole("button").nth(2)).toHaveText("Stats");
  await expect(side.getByRole("button").nth(5)).toHaveText("Recaps");

  // Visit Stats and use the shortcut button
  await side.getByRole("button", { name: "Stats", exact: true }).click();
  await expect(page.locator("main")).toHaveAttribute("data-page", "stats");
  await page.getByRole("button", { name: /Weekly & monthly recaps/ }).click();
  await expect(page.locator("main")).toHaveAttribute("data-page", "recaps");
  await expect(
    page.getByRole("heading", { name: /Your recaps/ }),
  ).toBeVisible();
});

test("switches between Weekly/Monthly, Just me/With friends, and steps periods", async ({
  page,
}) => {
  await page.goto("/?page=recaps");
  const nextBtn = page.getByRole("button", { name: "Next period" });
  const prevBtn = page.getByRole("button", { name: "Previous period" });

  // Current period: Next is disabled
  await expect(nextBtn).toBeDisabled();
  const initialLabel = await page.locator(".recap-period-label").textContent();

  // Step back one week and forward again
  await prevBtn.click();
  await expect(nextBtn).toBeEnabled();
  await expect(page.locator(".recap-period-label")).not.toHaveText(
    initialLabel!,
  );
  await nextBtn.click();
  await expect(nextBtn).toBeDisabled();
  await expect(page.locator(".recap-period-label")).toHaveText(initialLabel!);

  // Switch to Monthly
  await page.getByRole("button", { name: "Monthly", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Monthly", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".recap-bar-chart")).toHaveClass(/is-month/);

  // Switch to With friends (Circle view)
  await page.getByRole("button", { name: "With friends", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Circle recap" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Friend leaderboard" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save or share circle recap" }),
  ).toBeVisible();

  // Step to previous month and back
  const monthLabel = await page.locator(".recap-period-label").textContent();
  await prevBtn.click();
  await expect(nextBtn).toBeEnabled();
  await expect(page.locator(".recap-period-label")).not.toHaveText(
    monthLabel!,
  );
  await nextBtn.click();
  await expect(nextBtn).toBeDisabled();
});

test("renders Recaps cleanly in Spanish and fits a 320px phone without overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/?page=recaps");
  await page
    .getByRole("combobox", { name: "App language", exact: true })
    .first()
    .selectOption("es");

  await expect(
    page.getByRole("heading", { name: /Tus resúmenes/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Semanal", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Mensual", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Solo yo", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Con amigos", exact: true }),
  ).toBeVisible();

  // Check overflow on Individual Weekly
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
    "individual weekly",
  ).toBeLessThanOrEqual(320);

  // Check overflow on Individual Monthly
  await page.getByRole("button", { name: "Mensual", exact: true }).click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
    "individual monthly",
  ).toBeLessThanOrEqual(320);

  // Check overflow on Circle Monthly
  await page.getByRole("button", { name: "Con amigos", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Clasificación de amigos" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
    "circle monthly",
  ).toBeLessThanOrEqual(320);

  // Check overflow on Circle Weekly
  await page.getByRole("button", { name: "Semanal", exact: true }).click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
    "circle weekly",
  ).toBeLessThanOrEqual(320);

  // Mobile bottom nav stays strictly 3 buttons
  const bottom = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(bottom.getByRole("button")).toHaveCount(3);
  expect(errors).toEqual([]);
});
