import { test, expect, type Page } from "./fixtures";

test.use({ locale: "en-GB" });
async function spanish(page: Page) {
  await page
    .getByRole("combobox", { name: "App language", exact: true })
    .first()
    .selectOption("es");
}
async function pick(page: Page, types: number[]) {
  const launcher = page.getByRole("button", {
    name: "Elegir tipos de Bristol",
    exact: true,
  });
  if (await launcher.isVisible()) await launcher.click();
  for (const type of types)
    await page
      .getByRole("button", { name: new RegExp(`^Tipo ${type}:`) })
      .filter({ visible: true })
      .click();
  const done = page.getByRole("button", {
    name: "¡Esa es la mía!",
    exact: true,
  });
  if (await done.isVisible()) await done.click();
}
test("switches languages without losing a draft, and remembers the selection", async ({
  page,
}) => {
  await page.goto("/?page=log");
  await page
    .getByRole("textbox", { name: "Give it a name", exact: true })
    .fill("Keep this exact English title");
  await spanish(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(
    page.getByRole("textbox", { name: "Ponle un nombre", exact: true }),
  ).toHaveValue("Keep this exact English title");
  await pick(page, [3, 5]);
  await page
    .getByRole("button", { name: "Valorar con 4 estrellas", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Guardar cagada", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("libros de historia");
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("daily-dump-demo-v1")!)[0],
  );
  expect(saved.title).toBe("Keep this exact English title");
  expect(saved.types).toEqual([3, 5]);
  expect(saved.rating).toBe(4);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(
    page.getByRole("form", { name: "Registrar cagada", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Idioma de la app", exact: true })
    .first()
    .selectOption("en");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const unchanged = await page.evaluate(
    (id) =>
      JSON.parse(localStorage.getItem("daily-dump-demo-v1")!).find(
        (e: { id: string }) => e.id === id,
      ),
    saved.id,
  );
  expect(unchanged).toEqual(saved);
});
test("translates validation, flags, and all seven Bristol options", async ({
  page,
}) => {
  await page.goto("/?page=log");
  await spanish(page);
  await page
    .getByRole("button", { name: "Guardar cagada", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Elige al menos un tipo de Bristol",
  );
  const launcher = page.getByRole("button", {
    name: "Elegir tipos de Bristol",
    exact: true,
  });
  if (await launcher.isVisible()) await launcher.click();
  for (const type of [
    "Bolitas duras",
    "Tronco grumoso",
    "Tronco agrietado",
    "Suave como la seda",
    "Blanditas",
    "Todo un puré",
    "Situación líquida",
  ])
    await expect(
      page
        .getByRole("button", { name: new RegExp(type) })
        .filter({ visible: true }),
    ).toBeVisible();
  const close = page.getByRole("button", {
    name: "Cerrar selector de tipos",
    exact: true,
  });
  if (await close.isVisible()) await close.click();
  await expect(
    page.getByRole("switch", { name: "Sangre", exact: true }),
  ).toHaveAttribute("aria-checked", "false");
  await page
    .getByRole("switch", { name: "Falsa alarma (sin resultado)", exact: true })
    .click();
  await expect(
    page.getByRole("switch", { name: "Sangre", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Registrar falsa alarma", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Falsa alarma anotada");
});
test("Spanish screens fit a 320px phone and include account and install copy", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/?page=log");
  await spanish(page);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [route, title] of [
    ["log", "Registrar cagada"],
    ["feed", "Actividad"],
    ["stats", "Todo bajo control"],
    ["wrapped", "Tu año. Sin filtros"],
    ["circle", "Tu gente de siempre"],
    ["settings", "Ponte cómodo"],
  ]) {
    await page.goto(`/?page=${route}`);
    await expect(
      page.getByRole(
        route === "log" ? "form" : route === "feed" ? "region" : "heading",
        {
          name: route === "feed" ? "Tu resumen personal" : new RegExp(title),
        },
      ),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      route,
    ).toBeLessThanOrEqual(320);
  }
  await expect(
    page
      .getByRole("combobox", { name: "Idioma de la app", exact: true })
      .nth(1),
  ).toHaveValue("es");
  await page
    .getByRole("button", { name: "Cómo instalar", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "Añadir a pantalla de inicio",
  );
  await page
    .getByRole("button", { name: "Cerrar ventana", exact: true })
    .click();
  await page.getByRole("button", { name: /Modo demo/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Crea");
  await expect(
    page.getByLabel("Correo electrónico", { exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test("Spanish browser defaults to Spanish before a preference is saved", async ({
  browser,
}) => {
  const context = await browser.newContext({
    locale: "es-MX",
    viewport: { width: 390, height: 844 },
    timezoneId: "America/Chicago",
  });
  const page = await context.newPage();
  await page.goto("/?page=log");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(
    page.getByRole("form", { name: "Registrar cagada", exact: true }),
  ).toBeVisible();
  expect(await page.locator('link[rel="manifest"]').getAttribute("href")).toBe(
    "/manifest-es.webmanifest",
  );
  await pick(page, [4]);
  await page
    .getByRole("button", { name: "Guardar cagada", exact: true })
    .click();
  await expect(page.getByRole("status")).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("daily-dump-demo-v1")!)[0].timezone,
    ),
  ).toBe("America/Chicago");
  await context.close();
});
