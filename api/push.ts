import type { VercelRequest, VercelResponse } from "./_lib/types.js";
import { z } from "zod";
import { adminClient, authenticate } from "./_lib/auth.js";
import { allowedEndpoint } from "./_lib/push.js";
const schema = z.object({
  language: z.enum(["en", "es"]).default("en"),
  endpoint: z
    .string()
    .max(2048)
    .refine(allowedEndpoint, "Unsupported push provider."),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(20).max(200),
    auth: z.string().min(10).max(100),
  }),
});
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!["POST", "DELETE"].includes(req.method || "")) {
    res.setHeader("Allow", "POST, DELETE");
    return res.status(405).end();
  }
  const auth = await authenticate(req, res);
  if (!auth) return;
  const db = adminClient();
  if (req.method === "DELETE") {
    const endpoint = (req.body as { endpoint?: unknown })?.endpoint;
    if (typeof endpoint !== "string")
      return res.status(400).json({ error: "Missing endpoint." });
    const { error } = await db
      .from("push_subscriptions")
      .delete()
      .eq("user_id", auth.user.id)
      .eq("endpoint", endpoint);
    if (error)
      return res.status(500).json({ error: "Could not disable this device." });
    const { count, error: countError } = await db
      .from("push_subscriptions")
      .select("endpoint", { count: "exact", head: true })
      .eq("user_id", auth.user.id);
    if (countError)
      return res.status(500).json({ error: "Could not disable this device." });
    return res.status(200).json({ ok: true, remaining: count ?? 0 });
  }
  if (!process.env.VAPID_PRIVATE_KEY)
    return res
      .status(503)
      .json({ error: "Push notifications have not been configured yet." });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: parsed.error.issues[0].message });
  // Remove a stale ownership binding on a shared device only after authenticating the new user.
  const { language, ...subscription } = parsed.data;
  const { error } = await db.from("push_subscriptions").upsert({
    user_id: auth.user.id,
    endpoint: parsed.data.endpoint,
    subscription,
    language,
  });
  return res
    .status(error ? 500 : 200)
    .json(error ? { error: "Could not register this device." } : { ok: true });
}
