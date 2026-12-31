import { chromium, devices } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
const origin = process.env.LIVE_URL || "https://daily-dump-lac.vercel.app";
const admin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } },
);
const browser = await chromium.launch();
const created = [];
const createdEmails = [];
const contexts = [];
let checks = 0;
function check(condition, label) {
  assert.ok(condition, label);
  checks++;
  console.log(`✓ ${label}`);
}
async function phone(zone) {
  const context = await browser.newContext({
    ...devices["iPhone 13"],
    defaultBrowserType: "chromium",
    timezoneId: zone,
    serviceWorkers: "allow",
  });
  contexts.push(context);
  const page = await context.newPage();
  return { context, page };
}
async function signup(page, name) {
  const email = `daily-dump-phone-${randomUUID()}@example.com`;
  const password = randomBytes(24).toString("base64url");
  createdEmails.push(email);
  await page.getByLabel("Your name", { exact: true }).fill(name);
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create my account", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Good shit. Good company.", exact: true })
    .waitFor({ state: "hidden", timeout: 20000 });
  const { data } = await admin.auth.admin.listUsers({ perPage: 100 });
  const user = data.users.find((u) => u.email === email);
  assert.ok(user);
  created.push(user.id);
  await page.locator(".loading-screen").waitFor({ state: "hidden" });
  return user;
}
async function choose(page, types) {
  await page
    .getByRole("button", { name: "Choose Bristol types", exact: true })
    .click();
  for (const n of types)
    await page
      .getByRole("button", { name: new RegExp(`^Type ${n}:`) })
      .filter({ visible: true })
      .click();
  await page
    .getByRole("button", { name: "That’s my shit", exact: true })
    .click();
}
try {
  const { context, page } = await phone("Europe/Madrid");
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(origin);
  await page.getByRole("button", { name: /Demo mode/ }).click();
  const owner = await signup(page, "Phone Madrid");
  check(true, "Phone signup creates a working password account");
  await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("button", { name: "Log a shit", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Give it a name" })
    .fill("Phone test mixed log");
  await choose(page, [3, 5]);
  await page.getByRole("button", { name: "Rate 4 stars", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Location name" })
    .fill("Phone test private throne");
  await page
    .getByRole("button", { name: "Log this shit", exact: true })
    .click();
  await page
    .getByRole("status")
    .filter({ hasText: "history books" })
    .waitFor({ timeout: 20000 });
  check(true, "Phone logs mixed types through the production API");
  await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("button", { name: "Feed", exact: true })
    .click();
  await page.getByText("Phone test mixed log", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Edit entry", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Give it a name" })
    .fill("Phone test edited log");
  await choose(page, [5, 6]);
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByText("Types 3 + 6 · A mixed bag", { exact: true }).waitFor();
  check(true, "Phone editing saves the updated mixed selection");
  await page
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: /Your circle/ })
    .click();
  const invite = await page
    .getByRole("textbox", { name: "Your private invite link" })
    .inputValue();
  const friendPhone = await phone("America/Chicago");
  const friendPage = friendPhone.page;
  await friendPage.goto(invite);
  await friendPage
    .getByRole("button", { name: "Sign in to accept", exact: true })
    .click();
  const friend = await signup(friendPage, "Phone Chicago");
  await friendPage
    .getByRole("button", { name: "Accept invitation", exact: true })
    .click();
  await friendPage
    .getByRole("heading", { name: "Phone Madrid", exact: true })
    .waitFor();
  check(true, "Invite link joins a second account from a Chicago phone");
  await friendPage
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("button", { name: "Feed", exact: true })
    .click();
  await friendPage.getByText("Phone test edited log", { exact: true }).click();
  await friendPage.getByRole("dialog").waitFor();
  check(
    !(await friendPage
      .getByText("Phone test private throne", { exact: true })
      .count()),
    "Friend detail UI hides the owner’s private location",
  );
  await friendPage
    .getByRole("button", { name: "Close dialog", exact: true })
    .click();
  await page.goto(origin + "/?page=log");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.getByRole("form", { name: "Log a shit", exact: true }).waitFor();
  await context.setOffline(true);
  await page.reload();
  await page
    .getByRole("form", { name: "Log a shit", exact: true })
    .waitFor({ timeout: 20000 });
  await page
    .getByRole("textbox", { name: "Give it a name" })
    .fill("Phone offline log");
  await choose(page, [4]);
  await page
    .getByRole("button", { name: "Log this shit", exact: true })
    .click();
  await page
    .getByRole("status")
    .filter({ hasText: "Saved on this device" })
    .waitFor();
  check(true, "Installed shell opens offline and queues a real user’s log");
  await context.setOffline(false);
  await page
    .getByRole("status")
    .filter({ hasText: "safely synced" })
    .waitFor({ timeout: 30000 });
  const offline = await admin
    .from("entries")
    .select("id")
    .eq("user_id", owner.id)
    .eq("title", "Phone offline log");
  check(
    offline.data?.length === 1,
    "Offline queue syncs exactly one entry after reconnecting",
  );
  const cacheKeys = await page.evaluate(async () => {
    const result = [];
    for (const name of await caches.keys())
      for (const request of await (await caches.open(name)).keys())
        result.push(request.url);
    return result;
  });
  check(
    !cacheKeys.some((u) => u.includes("/api/") || u.includes(".supabase.co")),
    "Service worker caches contain no API or private data",
  );
  check(errors.length === 0, "No runtime errors in the live phone flow");
  console.log(`${checks} live phone checks passed.`);
} finally {
  for (const context of contexts) await context.close();
  await browser.close();
  const remaining = await admin.auth.admin.listUsers({ perPage: 100 });
  for (const user of remaining.data.users)
    if (createdEmails.includes(user.email) && !created.includes(user.id))
      created.push(user.id);
  for (const id of created) {
    const { data } = await admin.storage.from("entry-photos").list(id);
    if (data?.length)
      await admin.storage
        .from("entry-photos")
        .remove(data.map((x) => `${id}/${x.name}`));
    await admin.auth.admin.deleteUser(id);
  }
}
