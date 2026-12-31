import { test, expect } from "./fixtures";

test.use({ locale: "en-GB" });

for (const remaining of [0, 1]) {
  test(`notification switch disables only this device (${remaining} others) and can re-enable it`, async ({
    page,
  }) => {
    await page.route("**/src/lib/supabase.ts", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `
        export const supabase = null;
        export class ApiError extends Error {}
        export async function api(path, body, method) {
          window.dispatchEvent(new CustomEvent('push-delete', { detail: { path, body, method } }));
          return { ok: true, remaining: ${remaining} };
        }
      `,
      }),
    );
    await page.route("**/src/lib/notifications.ts", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `export async function enablePush(data) {
        window.dispatchEvent(new Event('push-enable'));
        await data.updateProfile({ push_enabled: true });
      }`,
      }),
    );
    await page.addInitScript(() => {
      const state = {
        deleted: 0,
        enabled: 0,
        unsubscribed: 0,
        patches: [] as { push_enabled?: boolean }[],
      };
      Object.assign(window, { pushTest: state });
      window.addEventListener("profile-update", (e) =>
        state.patches.push((e as CustomEvent).detail),
      );
      window.addEventListener("push-delete", () => state.deleted++);
      window.addEventListener("push-enable", () => state.enabled++);
      Object.defineProperty(window, "PushManager", { value: class {} });
      Object.defineProperty(navigator.serviceWorker, "getRegistration", {
        value: async () => ({
          pushManager: {
            getSubscription: async () => ({
              endpoint: "https://push.example/device-a",
              unsubscribe: async () => {
                state.unsubscribed++;
                return true;
              },
            }),
          },
        }),
      });
    });
    await page.goto("/?page=feed");
    await page.evaluate(async () => {
      const path = "/tests/e2e/settings-harness.tsx";
      (await import(path)).mountSettings();
    });
    const toggle = page.getByRole("switch", {
      name: "Enable friend notifications",
      exact: true,
    });
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    const off = await page.evaluate(() => (window as any).pushTest);
    expect(off.deleted).toBe(1);
    expect(off.unsubscribed).toBe(1);
    expect(off.patches).toEqual(remaining ? [] : [{ push_enabled: false }]);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    const on = await page.evaluate(() => (window as any).pushTest);
    expect(on.deleted).toBe(1);
    expect(on.enabled).toBe(1);
    expect(on.patches.at(-1)).toEqual({ push_enabled: true });
  });
}
