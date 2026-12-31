import { test, expect } from "./fixtures";
import { readFileSync } from "node:fs";
test.use({ locale: "en-GB" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Unavailable", "NotFoundError");
    };
  });
});
async function openFallback(page: import("@playwright/test").Page) {
  await page
    .getByRole("button", { name: "Add a picture", exact: true })
    .click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Could not start the camera" })
    .waitFor();
}

test("a native tap opens capture and a camera file with missing MIME uses the fallback decoder", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.createImageBitmap = async () => {
      throw new Error("Decoder unavailable");
    };
  });
  await page.goto("/?page=log");
  await openFallback(page);
  const camera = page.getByLabel("Take a photo with your camera", {
    exact: true,
  });
  const box = await camera.boundingBox();
  expect(box!.width).toBeGreaterThan(100);
  expect(box!.height).toBeGreaterThanOrEqual(44);
  const chooser = page.waitForEvent("filechooser");
  await camera.click();
  await (
    await chooser
  ).setFiles({
    name: "camera.jpg",
    mimeType: "",
    buffer: readFileSync("public/icon-192.png"),
  });
  await expect(page.getByAltText("Your private attachment")).toBeVisible();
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
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("daily-dump-demo-v1")!)[0],
  );
  expect(saved.photo_path).toMatch(/^data:image\/jpeg/);
});
test("waits for photo processing before allowing submit and recovers from corrupt camera files", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = window.createImageBitmap.bind(window);
    window.createImageBitmap = new Proxy(original, {
      apply(target, thisArg, args) {
        return new Promise((resolve, reject) =>
          setTimeout(
            () => Reflect.apply(target, thisArg, args).then(resolve, reject),
            700,
          ),
        );
      },
    });
  });
  await page.goto("/?page=log");
  await openFallback(page);
  const camera = page.getByLabel("Take a photo with your camera", {
    exact: true,
  });
  await camera.setInputFiles({
    name: "bad.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("broken"),
  });
  await expect(
    page.getByRole("button", { name: "Preparing photo…", exact: true }),
  ).toBeDisabled();
  await expect(page.locator(".sketch-photo-progress")).toBeVisible();
  await expect(page.locator(".sketch-photo-error")).toContainText(
    "This image format could not be opened",
  );
  await expect(
    page.getByRole("button", { name: "Log this shit", exact: true }),
  ).toBeEnabled();
  await openFallback(page);
  await page
    .getByLabel("Take a photo with your camera", { exact: true })
    .setInputFiles("public/icon-192.png");
  await expect(page.getByAltText("Your private attachment")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("prepares a full-resolution camera JPEG within the preview size limit", async ({
  page,
}) => {
  const sharp = (await import("sharp")).default;
  const image = await sharp({
    create: { width: 8064, height: 6048, channels: 3, background: "#90816d" },
  })
    .jpeg()
    .toBuffer();
  await page.goto("/?page=log");
  await openFallback(page);
  await page
    .getByLabel("Take a photo with your camera", { exact: true })
    .setInputFiles({
      name: "capture.jpg",
      mimeType: "image/jpeg",
      buffer: image,
    });
  const preview = page.getByAltText("Your private attachment");
  await expect(preview).toBeVisible();
  const size = await preview.evaluate((image) => ({
    width: (image as HTMLImageElement).naturalWidth,
    height: (image as HTMLImageElement).naturalHeight,
  }));
  expect(Math.max(size.width, size.height)).toBe(1200);
  await expect(page.getByRole("alert")).toHaveCount(0);
});
