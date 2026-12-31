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
  await form
    .getByRole("button", { name: "Log this shit", exact: true })
    .click();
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

  await expect(
    page.getByRole("textbox", { name: "Give it a name" }),
  ).toHaveValue("Halfway draft");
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
  await expect(page.getByAltText("Your private attachment")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Give it a name" }),
  ).toHaveValue("Halfway draft");
  await expect(
    page.getByRole("textbox", { name: "Comment", exact: true }),
  ).toHaveValue("Do not lose me");
  await expect(
    page.getByRole("switch", { name: "Tryhard", exact: true }),
  ).toHaveAttribute("aria-checked", "true");

  const draftId = await page.evaluate(
    () =>
      JSON.parse(sessionStorage.getItem("daily-dump-log-draft-v1:demo-you")!)
        .id as string,
  );
  await page
    .getByRole("button", { name: "Log this shit", exact: true })
    .click();
  await expect(page.getByRole("status")).toBeVisible();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("daily-dump-log-draft-v1:demo-you"),
    ),
  ).toBeNull();
  const savedPhoto = await page.evaluate(
    () => JSON.parse(localStorage.getItem("daily-dump-demo-v1")!)[0].photo_path,
  );
  expect(savedPhoto).toMatch(/^data:image\/jpeg/);
  await expect
    .poll(() =>
      page.evaluate(async (id) => {
        const path = "/src/lib/draft.ts";
        return !!(await (await import(path)).loadDraftPhoto("demo-you", id));
      }, draftId),
    )
    .toBe(false);
  await page.reload();
  await expect(page.getByAltText("Your private attachment")).toHaveCount(0);
});

test("photo choices share one square and an attachment replaces them without moving the form", async ({
  page,
}) => {
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/?page=log");
    const tile = page.locator(".sketch-photo-tile");
    const camera = page.locator(".sketch-camera-button");
    const gallery = page.locator(".sketch-gallery-button");
    const type = page.getByRole("button", {
      name: "Choose Bristol types",
      exact: true,
    });
    const tileBox = (await tile.boundingBox())!;
    const typeBox = (await type.boundingBox())!;
    const cameraBox = (await camera.boundingBox())!;
    const galleryBox = (await gallery.boundingBox())!;
    const flagsY = (await page.locator(".sketch-flag-grid").boundingBox())!.y;
    expect(tileBox.width).toBeCloseTo(tileBox.height, 0);
    expect(tileBox.y).toBeCloseTo(typeBox.y, 0);
    expect(tileBox.width).toBeCloseTo(typeBox.width, 0);
    expect(cameraBox.height).toBeCloseTo(galleryBox.height, 0);
    expect(cameraBox.height).toBeGreaterThanOrEqual(44);
    expect(cameraBox.y + cameraBox.height).toBeCloseTo(galleryBox.y, 0);
    expect(galleryBox.y + galleryBox.height).toBeLessThanOrEqual(
      tileBox.y + tileBox.height,
    );
    for (const action of [camera, gallery]) {
      expect(
        await action.evaluate((el) => el.scrollHeight - el.clientHeight),
      ).toBeLessThanOrEqual(1);
    }

    await tile
      .getByLabel("Choose an optional picture")
      .setInputFiles("public/icon-192.png");
    const preview = tile.getByAltText("Your private attachment");
    await expect(preview).toBeVisible();
    await expect(tile.locator(".sketch-photo-action")).toHaveCount(0);
    const previewBox = (await preview.boundingBox())!;
    expect(previewBox.width).toBeCloseTo(previewBox.height, 0);
    expect(tileBox.width - previewBox.width).toBeLessThanOrEqual(8);
    expect((await tile.boundingBox())!.height).toBeCloseTo(tileBox.height, 0);
    expect(
      (await page.locator(".sketch-flag-grid").boundingBox())!.y,
    ).toBeCloseTo(flagsY, 0);

    await tile
      .getByRole("button", { name: "Remove picture", exact: true })
      .click();
    await expect(preview).toHaveCount(0);
    await expect(camera).toBeVisible();
    await expect(gallery).toBeVisible();
    expect((await tile.boundingBox())!.height).toBeCloseTo(tileBox.height, 0);
  }
  await page.setViewportSize({ width: 320, height: 844 });
  await page
    .getByRole("combobox", { name: "App language", exact: true })
    .first()
    .selectOption("es");
  await expect(page.locator(".sketch-camera-button")).toHaveText("Hacer foto");
  await expect(page.locator(".sketch-gallery-button")).toHaveText("Galería");
  for (const action of await page.locator(".sketch-photo-action").all()) {
    expect(
      await action.evaluate((el) => el.scrollHeight - el.clientHeight),
    ).toBeLessThanOrEqual(1);
  }
});

test("a photo-only draft survives reload and removing it clears the draft", async ({
  page,
}) => {
  await page.goto("/?page=log");
  await page
    .getByLabel("Choose an optional picture")
    .setInputFiles("public/icon-192.png");
  await expect(page.getByAltText("Your private attachment")).toBeVisible();
  await page.reload();
  await expect(page.getByAltText("Your private attachment")).toBeVisible();
  await page
    .getByRole("button", { name: "Remove picture", exact: true })
    .click();
  await page.reload();
  await expect(page.getByAltText("Your private attachment")).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("daily-dump-log-draft-v1:demo-you"),
    ),
  ).toBeNull();
});

test("upgrades existing offline storage without losing queued logs and isolates draft photos by account and draft", async ({
  page,
}) => {
  await page.goto("/?page=feed");
  const result = await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open("daily-dump-private", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("pending", { keyPath: "id" });
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction("pending", "readwrite");
        tx.objectStore("pending").put({
          id: "queued-1",
          userId: "u1",
          input: {},
        });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
      };
    });
    const draftPath = "/src/lib/draft.ts";
    const offlinePath = "/src/lib/offline.ts";
    const { saveDraftPhoto, loadDraftPhoto, clearDraftPhoto } = await import(
      draftPath
    );
    await saveDraftPhoto(
      "u1",
      "draft-1",
      new Blob(["first"], { type: "image/jpeg" }),
    );
    await saveDraftPhoto(
      "u2",
      "draft-2",
      new Blob(["second"], { type: "image/jpeg" }),
    );
    const restored = await loadDraftPhoto("u1", "draft-1");
    const wrongDraft = await loadDraftPhoto("u1", "different-draft");
    const wrongUser = await loadDraftPhoto("u3", "draft-1");
    await clearDraftPhoto("u1");
    return {
      restored: await restored.text(),
      wrongDraft: !!wrongDraft,
      wrongUser: !!wrongUser,
      cleared: !(await loadDraftPhoto("u1", "draft-1")),
      otherAccount: await (await loadDraftPhoto("u2", "draft-2")).text(),
      pending: (await (await import(offlinePath)).queued("u1")).map(
        (e: { id: string }) => e.id,
      ),
    };
  });
  expect(result).toEqual({
    restored: "first",
    wrongDraft: false,
    wrongUser: false,
    cleared: true,
    otherAccount: "second",
    pending: ["queued-1"],
  });
});
