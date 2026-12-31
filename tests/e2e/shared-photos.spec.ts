import { test, expect } from "./fixtures";
test.use({ locale: "en-GB" });

test("friends can see a shared entry photo without edit or delete permissions", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "daily-dump-demo-v1",
      JSON.stringify([
        {
          id: "friend-photo",
          user_id: "demo-sam",
          occurred_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
          local_date: "2026-12-31",
          timezone: "UTC",
          title: "A shared photo",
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
          photo_path:
            "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0uUAAAAASUVORK5CYII=",
        },
      ]),
    );
  });
  await page.goto("/?page=feed");
  const entry = page.locator('[data-entry-id="friend-photo"]');
  await expect(entry).toContainText("Photo");
  await entry.locator(".feed-entry-content").click();
  const dialog = page.getByRole("dialog", {
    name: "A moment in history",
    exact: true,
  });
  await expect(
    dialog.getByAltText("Entry photo", { exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Edit entry", exact: true }),
  ).toHaveCount(0);
  await expect(
    dialog.getByRole("button", { name: "Delete entry", exact: true }),
  ).toHaveCount(0);
});
