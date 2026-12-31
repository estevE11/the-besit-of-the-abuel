import * as webpush from "web-push";
import { adminClient } from "./auth.js";
import { entryPushCopy, receivesEntryPush } from "../../src/lib/push-copy.js";
import { isUnusualPlace } from "../../src/lib/unusual-place.js";
export function allowedEndpoint(value: string) {
  try {
    const u = new URL(value);
    return (
      u.protocol === "https:" &&
      u.port === "" &&
      !u.username &&
      !u.password &&
      (u.hostname === "fcm.googleapis.com" ||
        u.hostname === "updates.push.services.mozilla.com" ||
        u.hostname === "web.push.apple.com" ||
        u.hostname.endsWith(".push.apple.com"))
    );
  } catch {
    return false;
  }
}
export async function notifyFriends(userId: string, entryId: string) {
  if (
    !process.env.VAPID_PUBLIC_KEY ||
    !process.env.VAPID_PRIVATE_KEY ||
    !process.env.VAPID_SUBJECT
  )
    return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT,
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY,
  );
  const db = adminClient();
  const { data: entry } = await db
    .from("entries")
    .select("*")
    .eq("id", entryId)
    .single();
  if (!entry || entry.user_id !== userId || entry.visibility !== "circle")
    return;
  const { data: friends, error } = await db
    .from("friendships")
    .select("user_id")
    .eq("friend_id", userId)
    .eq("notify", true);
  if (error) throw error;
  if (!friends?.length) return;
  const { data: enabled } = await db
    .from("profiles")
    .select("id,push_enabled,push_fake_enabled")
    .in(
      "id",
      friends.map((f) => f.user_id),
    )
    .eq("push_enabled", true);
  const recipients = enabled?.filter((p) => receivesEntryPush(p, entry.fake));
  if (!recipients?.length) return;
  const { data: subs } = await db
    .from("push_subscriptions")
    .select("endpoint,subscription,language")
    .in(
      "user_id",
      recipients.map((p) => p.id),
    );
  if (!subs?.length) return;
  const [{ data: author }, { data: detail }] = await Promise.all([
    db.from("profiles").select("display_name").eq("id", userId).single(),
    db
      .from("entry_details")
      .select("photo_path,latitude,longitude,location_shared")
      .eq("entry_id", entryId)
      .single(),
  ]);
  let unusualPlace = false;
  if (
    !entry.fake &&
    detail?.location_shared &&
    detail.latitude != null &&
    detail.longitude != null
  ) {
    const since = new Date(
      new Date(entry.occurred_at).getTime() - 90 * 86400000,
    ).toISOString();
    const { data: history } = await db
      .from("entries")
      .select("id,entry_details(latitude,longitude,location_shared)")
      .eq("user_id", userId)
      .eq("fake", false)
      .eq("visibility", "circle")
      .neq("id", entryId)
      .lt("occurred_at", entry.occurred_at)
      .gte("occurred_at", since)
      .order("occurred_at", { ascending: false })
      .limit(200);
    const previous = (history || []).flatMap((row) => {
      const details = Array.isArray(row.entry_details)
        ? row.entry_details
        : [row.entry_details];
      return details.filter(
        (d) => d?.location_shared && d.latitude != null && d.longitude != null,
      );
    });
    unusualPlace = isUnusualPlace(detail, previous);
  }
  // Only a photo indicator and broad unusual-place hint; never send images,
  // signed photo URLs, coordinates, addresses or private place names.

  await Promise.allSettled(
    (subs || [])
      .filter((s) => allowedEndpoint(s.endpoint))
      .map(async (s) => {
        try {
          await webpush.sendNotification(
            s.subscription,
            JSON.stringify({
              ...entryPushCopy(s.language, {
                ...entry,
                name: author?.display_name || "",
                hasPhoto: !!detail?.photo_path,
                unusualPlace,
              }),
              language: s.language,
              entryId,
              url: `/?page=feed&entry=${encodeURIComponent(entryId)}`,
              tag: entryId,
            }),
            { TTL: 3600, timeout: 8000 },
          );
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410)
            await db
              .from("push_subscriptions")
              .delete()
              .eq("endpoint", s.endpoint);
          else throw error;
        }
      }),
  );
}
