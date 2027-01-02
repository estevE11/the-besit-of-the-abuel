import { test, expect } from "./fixtures";
test.beforeEach(async ({ page }) => {
  await page.goto("/?page=log");
});
async function openTypes(page: import("@playwright/test").Page) {
  const button = page.getByRole("button", {
    name: "Choose Bristol types",
    exact: true,
  });
  if (await button.isVisible()) await button.click();
}
async function finishTypes(page: import("@playwright/test").Page) {
  const button = page.getByRole("button", {
    name: "That’s my shit",
    exact: true,
  });
  if (await button.isVisible()) await button.click();
}
test("logs a mixed entry as one event, with all selected types", async ({
  page,
}) => {
  await page
    .getByRole("textbox", { name: "Give it a name" })
    .fill("Mixed masterpiece");
  await openTypes(page);
  await page
    .getByRole("button", { name: /Type 3: Cracked log/ })
    .filter({ visible: true })
    .click();
  await page
    .getByRole("button", { name: /Type 5: Soft blobs/ })
    .filter({ visible: true })
    .click();
  await expect(
    page
      .getByRole("button", { name: /Type 3: Cracked log/ })
      .filter({ visible: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page
      .getByRole("button", { name: /Type 5: Soft blobs/ })
      .filter({ visible: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await finishTypes(page);
  await page.getByRole("button", { name: "Rate 5 stars", exact: true }).click();
  await page.getByRole("switch", { name: "A perfect poop" }).click();
  await page
    .getByRole("button", { name: "Log this shit", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("history books");
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("daily-dump-demo-v1")!)[0],
  );
  expect(saved.types).toEqual([3, 5]);
  expect(saved.rating).toBe(5);
  expect(saved.perfect).toBe(true);
  await page.goto("/?page=feed");
  await expect(page.getByText("Mixed masterpiece")).toBeVisible();
  await expect(page.getByText("Types 3 + 5 · A mixed bag")).toBeVisible();
});
test("false alarm disables other fields and drops their values", async ({
  page,
}) => {
  await openTypes(page);
  await page
    .getByRole("button", { name: /Type 4: Smooth operator/ })
    .filter({ visible: true })
    .click();
  await finishTypes(page);
  await page.getByRole("switch", { name: "Blood", exact: true }).click();
  await page.getByRole("switch", { name: "False alarm (fake)" }).click();
  if (
    await page
      .getByRole("button", { name: "Choose Bristol types", exact: true })
      .isVisible()
  )
    await expect(
      page.getByRole("button", { name: "Choose Bristol types", exact: true }),
    ).toBeDisabled();
  else
    await expect(
      page
        .getByRole("button", { name: /Type 4: Smooth operator/ })
        .filter({ visible: true }),
    ).toBeDisabled();
  await expect(
    page.getByRole("switch", { name: "Blood", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("textbox", { name: "Give it a name" }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Log false alarm", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("False alarm");
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("daily-dump-demo-v1")!)[0],
  );
  expect(saved.fake).toBe(true);
  expect(saved.types).toEqual([]);
  expect(saved.blood).toBe(false);
  expect(saved.rating).toBe(0);
});
test("requires a type, supports deselecting, and keeps zero rating", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Log this shit", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("at least one");
  await openTypes(page);
  const option = page
    .getByRole("button", { name: /Type 1: Little pebbles/ })
    .filter({ visible: true });
  await option.click();
  await option.click();
  await expect(option).toHaveAttribute("aria-pressed", "false");
  await option.click();
  await finishTypes(page);
  const star = page.getByRole("button", { name: "Rate 3 stars", exact: true });
  await star.click();
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "false");
  await page
    .getByRole("button", { name: "Log this shit", exact: true })
    .click();
  await expect(page.getByRole("status")).toBeVisible();
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("daily-dump-demo-v1")!)[0],
  );
  expect(saved.rating).toBe(0);
});
test("matches the sketch's order and two-column panels on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const form = page.getByRole("form", { name: "Log a shit", exact: true });
  await expect(form).toBeVisible();
  await expect(page.locator(".welcome-hero")).toHaveCount(0);
  const date = await form.locator(".sketch-date").boundingBox();
  const stars = await form
    .getByRole("group", { name: "Rating from 0 to 5" })
    .boundingBox();
  const name = await form
    .getByRole("textbox", { name: "Give it a name" })
    .boundingBox();
  const type = await form
    .getByRole("button", { name: "Choose Bristol types", exact: true })
    .boundingBox();
  const photo = await form.locator(".sketch-photo-tile").boundingBox();
  const blood = await form
    .getByRole("switch", { name: "Blood", exact: true })
    .boundingBox();
  const perfect = await form
    .getByRole("switch", { name: "A perfect poop", exact: true })
    .boundingBox();
  const fake = await form
    .getByRole("switch", { name: "False alarm (fake)", exact: true })
    .boundingBox();
  const smell = await form
    .getByRole("switch", { name: "Terrible smell", exact: true })
    .boundingBox();
  const comment = await form
    .getByRole("textbox", { name: "Comment", exact: true })
    .boundingBox();
  const location = await form
    .getByRole("button", { name: "Use my location", exact: true })
    .boundingBox();
  expect(date!.y).toBeLessThan(stars!.y);
  expect(stars!.y).toBeLessThan(name!.y);
  expect(name!.y).toBeLessThan(type!.y);
  expect(type!.y).toBeCloseTo(photo!.y, 0);
  expect(type!.width).toBeCloseTo(photo!.width, 0);
  expect(type!.y).toBeLessThan(blood!.y);
  expect(blood!.y).toBeCloseTo(perfect!.y, 0);
  expect(blood!.x).toBeLessThan(perfect!.x);
  expect(fake!.y).toBeCloseTo(smell!.y, 0);
  expect(fake!.x).toBeLessThan(smell!.x);
  expect(blood!.y).toBeLessThan(fake!.y);
  expect(fake!.y).toBeLessThan(comment!.y);
  expect(comment!.y).toBeLessThan(location!.y);
  await expect(
    form.getByRole("textbox", { name: "Comment", exact: true }),
  ).toBeVisible();
  await form
    .getByRole("textbox", { name: "Comment", exact: true })
    .fill("Always-visible comment");
  await openTypes(page);
  await page
    .getByRole("button", { name: /Type 4: Smooth operator/ })
    .filter({ visible: true })
    .click();
  await finishTypes(page);
  await form
    .getByRole("button", { name: "Log this shit", exact: true })
    .click();
  await expect(page.getByRole("status")).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("daily-dump-demo-v1")!)[0].comment,
    ),
  ).toBe("Always-visible comment");
});
test("supports automatic location and an optional photo", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 41.38, longitude: 2.17 });
  await openTypes(page);
  await page
    .getByRole("button", { name: /Type 2: Lumpy log/ })
    .filter({ visible: true })
    .click();
  await finishTypes(page);
  await expect(
    page.getByRole("textbox", { name: "Location name" }),
  ).toHaveCount(0);
  await page
    .getByLabel("Choose an optional picture")
    .setInputFiles("public/icon-192.png");
  await expect(page.getByAltText("Your private attachment")).toBeVisible();
  await page
    .getByRole("button", { name: "Log this shit", exact: true })
    .click();
  await expect(page.getByRole("status")).toBeVisible();
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("daily-dump-demo-v1")!)[0],
  );
  expect(saved.latitude).toBe(41.38);
  expect(saved.longitude).toBe(2.17);
  expect(saved.photo_path).toMatch(/^data:image\/jpeg/);
  await page.goto("/?page=feed");
  await page
    .getByRole("button", { name: "Edit entry", exact: true })
    .first()
    .click();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Give it a name" })
    .fill("Photo memory edited");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  const edited = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("daily-dump-demo-v1")!).find(
      (e: { title: string }) => e.title === "Photo memory edited",
    ),
  );
  expect(edited.photo_path).toBe(saved.photo_path);
});
test("navigation and layout work at narrow widths", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await expect(
    page.getByRole("form", { name: "Log a shit", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("button", { name: "Stats", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /A regular look/ }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Whose stats" })
    .selectOption("demo-sam");
  await expect(page.getByText("Sam · Chicago")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
test("all pages render without runtime errors", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const p of ["feed", "stats", "wrapped", "circle", "settings"]) {
    await page.goto(`/?page=${p}`);
    await expect(page.locator("main h1")).toBeVisible();
  }
  expect(errors).toEqual([]);
  await page.goto("/?page=log");
  await page.screenshot({
    path: `test-results/${testInfo.project.name}-home.png`,
    fullPage: true,
  });
});

// Native camera/gallery UI is controlled by the phone. Verify each tap routes
// to the correct input and captured photos use the existing attachment pipeline.
test("offers camera capture and a separate gallery picker", async ({
  page,
}) => {
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await page.getByRole("button", { name: "Take photo", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Take photo", exact: true }),
  ).toBeVisible();
  const cameraChooser = page.waitForEvent("filechooser");
  await page
    .getByLabel("Take a photo with your camera", { exact: true })
    .click();
  const camera = await cameraChooser;
  expect(await camera.element().getAttribute("capture")).toBe("environment");
  expect(await camera.element().getAttribute("accept")).toBe("image/*");
  await camera.setFiles("public/icon-192.png");
  await expect(page.getByAltText("Your private attachment")).toBeVisible();
  await expect(page.locator(".sketch-photo-action")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Remove picture", exact: true })
    .click();
  const galleryChooser = page.waitForEvent("filechooser");
  await page.getByLabel("Choose an optional picture", { exact: true }).click();
  const gallery = await galleryChooser;
  expect(await gallery.element().getAttribute("capture")).toBeNull();
  await gallery.setFiles("public/icon-192.png");
  await expect(page.getByAltText("Your private attachment")).toBeVisible();
  await page
    .getByRole("button", { name: "Remove picture", exact: true })
    .click();
  await expect(page.getByAltText("Your private attachment")).toHaveCount(0);
  await page
    .getByRole("switch", { name: "False alarm (fake)", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Take photo", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByLabel("Choose an optional picture", { exact: true }),
  ).toBeDisabled();
});
