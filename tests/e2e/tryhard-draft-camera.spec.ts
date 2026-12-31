import { test, expect } from "./fixtures";

test.use({ locale: "en-GB" });

async function pickType(page: import("@playwright/test").Page, type: number) {
  await page
    .getByRole("button", { name: "Choose Bristol types", exact: true })
    .click();
  await page
    .getByRole("button", { name: new RegExp(`^Type ${type}:`) })
    .filter({ visible: true })
    .click();
  await page
    .getByRole("button", { name: "That’s my shit", exact: true })
    .click();
}

test("tryhard toggle sits below fake/smell, saves, and shows in feed and stats", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?page=log");
  const form = page.getByRole("form", { name: "Log a shit", exact: true });
  const fakeBox = await form
    .getByRole("switch", { name: "False alarm (fake)", exact: true })
    .boundingBox();
  const tryhard = form.getByRole("switch", { name: "Tryhard", exact: true });
  const tryhardBox = await tryhard.boundingBox();
  const commentBox = await form
    .getByRole("textbox", { name: "Comment", exact: true })
    .boundingBox();
  expect(fakeBox!.y).toBeLessThan(tryhardBox!.y);
  expect(tryhardBox!.y).toBeLessThan(commentBox!.y);
  await expect(tryhard).toHaveAttribute("aria-checked", "false");

  await tryhard.click();
  await expect(tryhard).toHaveAttribute("aria-checked", "true");
  await form
    .getByRole("switch", { name: "False alarm (fake)", exact: true })
    .click();
  await expect(tryhard).toBeDisabled();
  await form
    .getByRole("switch", { name: "False alarm (fake)", exact: true })
    .click();
  await expect(tryhard).toBeEnabled();

  await form
    .getByRole("textbox", { name: "Give it a name" })
    .fill("Maximum effort log");
  await pickType(page, 4);
  await form.getByRole("button", { name: "Log this shit", exact: true }).click();
  await expect(page.getByRole("status")).toBeVisible();

  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("daily-dump-demo-v1")!)[0],
  );
  expect(saved.tryhard).toBe(true);

  await page.goto("/?page=feed");
  const entryCard = page.locator("article.feed-entry").first();
  await expect(entryCard).toContainText("Maximum effort log");
  await expect(entryCard.locator(".tryhard-badge")).toContainText("Tryhard");

  await page.goto("/?page=stats");
  await expect(page.locator(".extras-card")).toContainText("Tryhard");
});

test("preserves log draft and photo across page switches and clears on save", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?page=log");
  await page
    .getByRole("textbox", { name: "Give it a name" })
    .fill("Halfway draft");
  await page
    .getByRole("textbox", { name: "Comment", exact: true })
    .fill("Do not lose me");
  await page.getByRole("button", { name: "Rate 4 stars", exact: true }).click();
  await page.getByRole("switch", { name: "Tryhard", exact: true }).click();
  await pickType(page, 3);
  await page
    .getByLabel("Choose an optional picture")
    .setInputFiles("public/icon-192.png");
  await expect(page.getByAltText("Your private attachment")).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Mobile navigation" });
  await nav.getByRole("button", { name: "Feed", exact: true }).click();
  await expect(page.locator("main")).toHaveAttribute("data-page", "feed");
  await nav.getByRole("button", { name: "Log a shit", exact: true }).click();

  await expect(page.getByRole("textbox", { name: "Give it a name" })).toHaveValue(
    "Halfway draft",
  );
  await expect(
    page.getByRole("textbox", { name: "Comment", exact: true }),
  ).toHaveValue("Do not lose me");
  await expect(
    page.getByRole("button", { name: "Rate 4 stars", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("switch", { name: "Tryhard", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(page.getByAltText("Your private attachment")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("textbox", { name: "Give it a name" })).toHaveValue(
    "Halfway draft",
  );
  await expect(
    page.getByRole("textbox", { name: "Comment", exact: true }),
  ).toHaveValue("Do not lose me");
  await expect(
    page.getByRole("switch", { name: "Tryhard", exact: true }),
  ).toHaveAttribute("aria-checked", "true");

  await page
    .getByRole("button", { name: "Log this shit", exact: true })
    .click();
  await expect(page.getByRole("status")).toBeVisible();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("daily-dump-log-draft-v1:demo-you"),
    ),
  ).toBeNull();
});

test("gallery button does not overlap the photo tile on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?page=log");
  const photoBox = await page.locator(".sketch-photo-tile").boundingBox();
  const galleryBox = await page.locator(".sketch-gallery-button").boundingBox();
  const typeBox = await page
    .getByRole("button", { name: "Choose Bristol types", exact: true })
    .boundingBox();
  expect(typeBox!.y).toBeCloseTo(photoBox!.y, 0);
  expect(typeBox!.width).toBeCloseTo(photoBox!.width, 0);
  expect(galleryBox!.y).toBeGreaterThanOrEqual(
    photoBox!.y + photoBox!.height - 0.5,
  );
});
