// Verify only temporary subscription metadata; this never sends a push notification.
import { createClient } from "@supabase/supabase-js";
import { randomBytes, randomUUID } from "node:crypto";
import { generateVAPIDKeys } from "web-push";
import assert from "node:assert/strict";
const origin = process.env.LIVE_URL || "https://daily-dump-lac.vercel.app";
const admin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } },
);
const client = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY,
  { auth: { persistSession: false } },
);
let id;
try {
  const email = `daily-dump-language-${randomUUID()}@example.com`,
    password = randomBytes(24).toString("base64url");
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: "Language test" },
  });
  if (created.error) throw created.error;
  id = created.data.user.id;
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  const headers = {
    Authorization: `Bearer ${data.session.access_token}`,
    "Content-Type": "application/json",
  };
  const input = {
    endpoint: `https://fcm.googleapis.com/fcm/send/daily-dump-i18n-${randomUUID()}`,
    keys: {
      p256dh: generateVAPIDKeys().publicKey,
      auth: randomBytes(16).toString("base64url"),
    },
  };
  for (const language of ["es", "en"]) {
    const response = await fetch(`${origin}/api/push`, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...input, language }),
    });
    assert.equal(response.status, 200);
    const saved = await admin
      .from("push_subscriptions")
      .select("language,subscription")
      .eq("user_id", id)
      .single();
    assert.equal(saved.data.language, language);
    assert.equal(saved.data.subscription.language, undefined);
    console.log(`✓ Device subscription language persists as ${language}`);
  }
  const invalid = await fetch(`${origin}/api/push`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...input, language: "fr" }),
  });
  assert.equal(invalid.status, 400);
  console.log("✓ Unsupported notification languages are rejected");
  const removed = await fetch(`${origin}/api/push`, {
    method: "DELETE",
    headers,
    body: JSON.stringify({ endpoint: input.endpoint }),
  });
  assert.equal(removed.status, 200);
  console.log("✓ Localized subscriptions can still be removed");
} finally {
  if (id) await admin.auth.admin.deleteUser(id);
}
