import { test, expect } from "./fixtures";
test.use({ locale: "en-GB" });
test("deletes only an owner's chosen log after confirmation and updates stats and map", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const base = {
      user_id: "demo-you",
      occurred_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      local_date: "2026-12-30",
      timezone: "Europe/Madrid",
      title: "Keep this one",
      comment: "",
      types: [4],
      rating: 4,
      blood: false,
      perfect: false,
      fake: false,
      terrible_smell: false,
      visibility: "circle",
      location: null,
      latitude: null,
      longitude: null,
      photo_path: null,
    };
    if (!localStorage.getItem("delete-test-seeded")) {
      localStorage.setItem(
        "daily-dump-demo-v1",
        JSON.stringify([
          {
            ...base,
            id: "delete-this",
            title: "Notification test",
            latitude: 41.38,
            longitude: 2.17,
          },
          { ...base, id: "keep-this" },
          {
            ...base,
            id: "friend-log",
            user_id: "demo-sam",
            title: "Friend’s log",
          },
        ]),
      );
      localStorage.setItem("delete-test-seeded", "true");
    }
  });
  await page.goto("/?page=feed");
  const entry = page.locator('[data-entry-id="delete-this"]');
  await expect(
    page
      .locator('[data-entry-id="friend-log"]')
      .getByRole("button", { name: "Delete entry", exact: true }),
  ).toHaveCount(0);
  await entry
    .getByRole("button", { name: "Delete entry", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Delete this log?",
    exact: true,
  });
  await expect(dialog).toContainText("Notification test");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(entry).toBeVisible();
  await entry
    .getByRole("button", { name: "Delete entry", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Delete entry", exact: true })
    .click();
  await expect(entry).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("Entry deleted.");
  await expect(
    page
      .getByRole("region", { name: "Your personal summary", exact: true })
      .locator(".summary-stat-value")
      .first(),
  ).toHaveText("1");
  await expect(page.locator('[data-entry-id="keep-this"]')).toBeVisible();
  await page.reload();
  await expect(entry).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("daily-dump-demo-v1")!).some(
        (entry: { id: string }) => entry.id === "delete-this",
      ),
    ),
  ).toBe(false);
  await page.goto("/?page=stats");
  await expect(
    page.getByRole("region", { name: "Where it happened", exact: true }),
  ).toContainText("0 mapped logs");
});
test("Spanish deletion labels and cancellation work", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("daily-dump-language", "es"),
  );
  await page.goto("/?page=feed");
  await page
    .getByRole("button", { name: "Eliminar registro", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog", {
    name: "¿Eliminar este registro?",
    exact: true,
  });
  await expect(
    dialog.getByRole("button", { name: "Eliminar registro", exact: true }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(dialog).toHaveCount(0);
});
