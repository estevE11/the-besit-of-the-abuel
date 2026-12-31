import { test, expect } from "./fixtures";
test.use({
  locale: "en-GB",
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});
test("captures from the live camera into the form and releases the camera", async ({
  page,
}) => {
  await page.goto("/?page=log");
  await page
    .getByLabel("Give it a name", { exact: true })
    .fill("Live camera draft");
  await page
    .getByRole("button", { name: "Add a picture", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Take photo", exact: true });
  const shutter = dialog.getByRole("button", {
    name: "Take photo",
    exact: true,
  });
  await expect(shutter).toBeEnabled();
  const track = await dialog
    .locator("video")
    .evaluateHandle(
      (video) =>
        (
          (video as HTMLVideoElement).srcObject as MediaStream
        ).getVideoTracks()[0],
    );
  await shutter.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByAltText("Your private attachment")).toBeVisible();
  await expect(page.getByLabel("Give it a name", { exact: true })).toHaveValue(
    "Live camera draft",
  );
  expect(await track.evaluate((track) => track.readyState)).toBe("ended");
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
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("daily-dump-demo-v1")!)[0].photo_path,
    ),
  ).toMatch(/^data:image\/jpeg/);
});
test("closing the camera stops its stream without clearing the draft", async ({
  page,
}) => {
  await page.goto("/?page=log");
  await page
    .getByLabel("Give it a name", { exact: true })
    .fill("Keep this draft");
  await page
    .getByRole("button", { name: "Add a picture", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Take photo", exact: true });
  await expect(
    dialog.getByRole("button", { name: "Take photo", exact: true }),
  ).toBeEnabled();
  const track = await dialog
    .locator("video")
    .evaluateHandle(
      (video) =>
        (
          (video as HTMLVideoElement).srcObject as MediaStream
        ).getVideoTracks()[0],
    );
  await dialog
    .getByRole("button", { name: "Close dialog", exact: true })
    .click();
  expect(await track.evaluate((track) => track.readyState)).toBe("ended");
  await expect(page.getByLabel("Give it a name", { exact: true })).toHaveValue(
    "Keep this draft",
  );
});
