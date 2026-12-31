// Creates only temporary test users in the configured project, and removes them in finally.
import { createClient } from "@supabase/supabase-js";
import { randomUUID, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const url = process.env.SUPABASE_URL,
  anon = process.env.SUPABASE_ANON_KEY,
  service = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anon || !service)
  throw new Error("Load the project environment before running this check.");
const admin = createClient(url, service, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const users = [];
const uploaded = [];
let checks = 0;
function check(condition, label) {
  assert.ok(condition, label);
  console.log(`✓ ${label}`);
  checks++;
}
async function createUser(name, timezone) {
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = `daily-dump-test-${randomUUID()}@example.com`;
  const password = randomBytes(24).toString("base64url");
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: name, timezone },
  });
  if (error) throw error;
  users.push(data.user.id);
  const login = await client.auth.signInWithPassword({ email, password });
  if (login.error) throw login.error;
  return { id: data.user.id, client, token: login.data.session.access_token };
}
try {
  const owner = await createUser("Test Madrid", "Europe/Madrid");
  const friend = await createUser("Test Chicago", "America/Chicago");
  const outsider = await createUser("Test outsider", "UTC");
  const profile = await owner.client
    .from("profiles")
    .select("*")
    .eq("id", owner.id)
    .single();
  check(
    profile.data?.timezone === "Europe/Madrid",
    "Signup records the IANA timezone",
  );
  const privateInvite = await outsider.client
    .from("invites")
    .select("*")
    .eq("user_id", owner.id);
  check(
    !privateInvite.data?.length,
    "Other accounts cannot read your invite code",
  );
  const invite = await owner.client.from("invites").select("code").single();
  const joined = await friend.client.rpc("accept_invite", {
    invite_code: invite.data.code,
  });
  check(
    !joined.error && joined.data === owner.id,
    "Invite creates a friendship",
  );
  const reciprocal = await owner.client.from("friendships").select("*");
  check(
    reciprocal.data?.some((r) => r.friend_id === friend.id),
    "Friendship is mutual",
  );
  const path = `${owner.id}/test-${randomUUID()}.png`;
  const png = await readFile("public/icon-192.png");
  const upload = await owner.client.storage
    .from("entry-photos")
    .upload(path, png, { contentType: "image/png" });
  if (upload.error) throw upload.error;
  uploaded.push(path);
  const payload = {
    id: randomUUID(),
    occurred_at: "2025-01-01T04:30:00Z",
    timezone: "America/Chicago",
    title: "Private integration test",
    comment: "Synthetic test data",
    types: [3, 5],
    rating: 0,
    blood: false,
    perfect: true,
    fake: false,
    terrible_smell: false,
    visibility: "circle",
    location: "Private test location",
    latitude: 42,
    longitude: -87,
    photo_path: path,
  };
  const save = await owner.client.rpc("save_entry", { payload });
  if (save.error) throw save.error;
  check(
    save.data.created && save.data.entry.types.join(",") === "3,5",
    "Mixed types persist as one entry",
  );
  check(
    save.data.entry.local_date === "2024-12-31",
    "Chicago year boundary uses the correct local date",
  );
  const retry = await owner.client.rpc("save_entry", { payload });
  if (retry.error) console.log("Retry error:", retry.error.message);
  else console.log("Retry created:", retry.data?.created);
  check(
    !retry.error && !retry.data.created,
    "Retry is idempotent and does not create another event",
  );
  const visible = await friend.client
    .from("entries")
    .select("*,entry_details(*)")
    .eq("id", payload.id)
    .single();
  check(
    !visible.error && visible.data.types.length === 2,
    "Friends can read shared entry types",
  );
  check(
    Array.isArray(visible.data.entry_details)
      ? visible.data.entry_details.length === 0
      : !visible.data.entry_details,
    "Friends cannot read exact location or photo paths",
  );
  const photo = await friend.client.storage
    .from("entry-photos")
    .createSignedUrl(path, 60);
  check(
    !!photo.error && !photo.data,
    "Friends cannot sign a private photo URL",
  );
  const ownPhoto = await owner.client.storage
    .from("entry-photos")
    .createSignedUrl(path, 60);
  check(
    !ownPhoto.error && !!ownPhoto.data.signedUrl,
    "Owner can access their private photo",
  );
  const none = await outsider.client
    .from("entries")
    .select("*")
    .eq("id", payload.id);
  check(!none.data?.length, "Unrelated accounts cannot read shared entries");
  const mapRows = async (client, id = payload.id) => {
    const result = await client.rpc("get_entry_locations", { entry_ids: [id] });
    if (result.error) throw result.error;
    return result.data;
  };
  check(
    !(await mapRows(friend.client)).length,
    "Older locations stay private on the map",
  );
  const sharedPin = await owner.client.rpc("save_entry", {
    payload: { ...payload, location_shared: true },
  });
  if (sharedPin.error) throw sharedPin.error;
  const friendPin = await mapRows(friend.client);
  check(
    friendPin.length === 1 &&
      friendPin[0].latitude === 42 &&
      Object.keys(friendPin[0]).sort().join(",") ===
        "entry_id,latitude,longitude",
    "Friends can read opted-in map pins without private names or photo paths",
  );
  check(
    !(await mapRows(outsider.client)).length,
    "Outsiders cannot read map pins",
  );
  const privatePin = await owner.client.rpc("save_entry", {
    payload: { ...payload, visibility: "private", location_shared: true },
  });
  if (privatePin.error) throw privatePin.error;
  check(
    !(await mapRows(friend.client)).length &&
      (await mapRows(owner.client)).length === 1,
    "Only-me map pins are visible only to their owner",
  );
  await owner.client.rpc("save_entry", {
    payload: { ...payload, location_shared: true },
  });
  const tamper = await friend.client.rpc("save_entry", { payload });
  check(!!tamper.error, "A friend cannot edit someone else’s entry");
  const badZone = await owner.client
    .from("profiles")
    .update({ timezone: "Invalid/Timezone" })
    .eq("id", owner.id);
  check(
    !!badZone.error,
    "Invalid profile timezones are rejected by the database",
  );
  const privateEntry = await owner.client.rpc("save_entry", {
    payload: { ...payload, id: randomUUID(), visibility: "private" },
  });
  if (privateEntry.error) throw privateEntry.error;
  const hidden = await friend.client
    .from("entries")
    .select("*")
    .eq("id", privateEntry.data.entry.id);
  check(!hidden.data?.length, "Only-me entries are hidden from friends");
  const fake = await owner.client.rpc("save_entry", {
    payload: { ...payload, id: randomUUID(), fake: true, blood: true },
  });
  if (fake.error) throw fake.error;
  check(
    fake.data.entry.types.length === 0 &&
      !fake.data.entry.blood &&
      fake.data.entry.rating === 0,
    "False alarms are normalized by the database too",
  );
  const fakeDetails = await owner.client
    .from("entry_details")
    .select("*")
    .eq("entry_id", fake.data.entry.id)
    .single();
  check(
    !fakeDetails.data.location && !fakeDetails.data.photo_path,
    "False alarms cannot retain private location or photo",
  );
  const push = await friend.client.from("push_subscriptions").select("*");
  check(
    !!push.error,
    "Device push endpoints are inaccessible to browser clients",
  );
  if (process.env.LIVE_URL) {
    const response = await fetch(`${process.env.LIVE_URL}/api/entries`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${owner.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...payload, id: randomUUID(), photo_path: null }),
    });
    const result = await response.json();
    check(
      response.status === 201 && result.created,
      "Production Vercel API saves a real authenticated entry",
    );
    const bad = await fetch(`${process.env.LIVE_URL}/api/entries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    check(bad.status === 401, "Production API rejects anonymous writes");
  }
  const removed = await owner.client.rpc("remove_friend", {
    other_id: friend.id,
  });
  if (removed.error) throw removed.error;
  check(
    !(await mapRows(friend.client)).length,
    "Removing a friend revokes map access immediately",
  );
  console.log(`${checks} live checks passed.`);
} finally {
  if (uploaded.length)
    await admin.storage.from("entry-photos").remove(uploaded);
  for (const id of users) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.error("Could not remove temporary test user", id);
  }
}
