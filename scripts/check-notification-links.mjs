// Use disposable accounts only; this never sends a push to real users.
import { chromium, devices, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
const origin = process.env.LIVE_URL || "https://daily-dump-lac.vercel.app";
const admin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } },
);
const users = [];
const browser = await chromium.launch();
async function user(name) {
  const email = `notification-link-${randomUUID()}@example.com`,
    password = randomBytes(24).toString("base64url");
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: name, timezone: "Europe/Madrid" },
  });
  if (created.error) throw created.error;
  users.push(created.data.user.id);
  const client = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY,
    { auth: { persistSession: false } },
  );
  const login = await client.auth.signInWithPassword({ email, password });
  if (login.error) throw login.error;
  return { id: created.data.user.id, email, password, client };
}
try {
  const owner = await user("Deep link author"),
    viewer = await user("Deep link viewer");
  const friendship = await admin.from("friendships").insert([
    { user_id: owner.id, friend_id: viewer.id },
    { user_id: viewer.id, friend_id: owner.id },
  ]);
  if (friendship.error) throw friendship.error;
  const payload = {
    id: randomUUID(),
    occurred_at: new Date().toISOString(),
    timezone: "Europe/Madrid",
    title: "The notification’s exact log",
    comment: "Details reached directly from the notification.",
    types: [3, 5],
    rating: 4,
    blood: false,
    perfect: true,
    fake: false,
    terrible_smell: false,
    visibility: "circle",
    location: null,
    latitude: null,
    longitude: null,
    photo_path: null,
  };
  const save = await owner.client.rpc("save_entry", { payload });
  if (save.error) throw save.error;
  const context = await browser.newContext({
    ...devices["iPhone 13"],
    locale: "en-GB",
  });
  const page = await context.newPage();
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
  const url = `${origin}/?page=feed&entry=${payload.id}`;
  await page.goto(url);
  await expect(
    page.getByRole("dialog", { name: "Sign in to view this log", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByLabel("Email address", { exact: true }).fill(viewer.email);
  await page.getByLabel("Password", { exact: true }).fill(viewer.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  let detail = page.getByRole("dialog", {
    name: "A moment in history",
    exact: true,
  });
  await expect(detail).toBeVisible({ timeout: 20000 });
  await expect(detail).toContainText(payload.title);
  await expect(detail).toContainText(payload.comment);
  await expect(detail).toContainText("3 + 5");
  console.log(
    "✓ Signed-out notification link opens the exact shared log after sign-in",
  );
  await detail
    .getByRole("button", { name: "Close dialog", exact: true })
    .click();
  assert.ok(!new URL(page.url()).searchParams.has("entry"));
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  console.log(
    "✓ Closing removes the deep link so refreshing does not reopen it",
  );
  await page.goto(`${origin}/?page=stats`);
  await page.goto(url);
  await expect(
    page.getByRole("dialog", { name: "A moment in history", exact: true }),
  ).toContainText(payload.title);
  console.log("✓ An already-signed-in app opens the matching log directly");
  const changed = await owner.client.rpc("save_entry", {
    payload: { ...payload, visibility: "private" },
  });
  if (changed.error) throw changed.error;
  await page.reload();
  await expect(
    page.getByRole("dialog", { name: "Log unavailable", exact: true }),
  ).toBeVisible({ timeout: 20000 });
  await expect(
    page.getByText("This log was deleted or is no longer shared with you.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).not.toContainText(payload.title);
  console.log("✓ Revoked sharing never exposes log details");
  await owner.client.from("entries").delete().eq("id", payload.id);
  await page.reload();
  await expect(
    page.getByRole("dialog", { name: "Log unavailable", exact: true }),
  ).toBeVisible({ timeout: 20000 });
  console.log("✓ Deleted log notification links show the unavailable state");
  await context.close();
  console.log("5 notification-link checks passed.");
} finally {
  await browser.close();
  for (const id of users) await admin.auth.admin.deleteUser(id);
}
