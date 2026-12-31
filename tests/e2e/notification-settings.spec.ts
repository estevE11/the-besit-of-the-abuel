import { test, expect } from "./fixtures";
test.use({ locale: "en-GB" });
test("fake notifications default off and previews follow the selected language", async ({
  page,
}) => {
  await page.goto("/?page=settings");
  const toggle = page.getByRole("switch", {
    name: "Include fake notifications",
    exact: true,
  });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await page.getByText("Preview examples", { exact: true }).click();
  await expect(page.locator(".notification-examples")).toContainText("Alberto");
  await expect(page.locator(".notification-examples")).toContainText("📷");
  const headings = await page
    .locator(".notification-examples > div > strong")
    .allTextContents();
  expect(headings).toEqual(["📷 Perfect!", "New arrival", "New territory"]);
  await expect(
    page.locator(".notification-examples > div > p").nth(1),
  ).toContainText("Andrew");
  await expect(
    page.locator(".notification-examples > div > p").nth(1),
  ).toContainText("Alberto");
  await page
    .getByRole("combobox", { name: "App language", exact: true })
    .first()
    .selectOption("es");
  await expect(
    page.getByRole("switch", {
      name: "Incluir avisos de falsas alarmas",
      exact: true,
    }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(page.locator(".notification-examples")).toContainText(
    "Ver ejemplos",
  );
  await expect(page.locator(".notification-examples")).toContainText(
    /nuevo|habitual/,
  );
});
