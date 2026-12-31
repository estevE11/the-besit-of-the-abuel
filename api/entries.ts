import type { VercelRequest, VercelResponse } from "./_lib/types.js";
import { waitUntil } from "@vercel/functions";
import { authenticate } from "./_lib/auth.js";
import { notifyFriends } from "./_lib/push.js";
import { entrySchema, normalizeEntry } from "../src/lib/model.js";
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  const auth = await authenticate(req, res);
  if (!auth) return;
  const parsed = entrySchema.safeParse(req.body);
  if (!parsed.success)
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid entry." });
  const input = normalizeEntry(parsed.data);
  if (input.photo_path && !input.photo_path.startsWith(`${auth.user.id}/`))
    return res.status(403).json({ error: "Invalid photo owner." });
  const { data, error } = await auth.client.rpc("save_entry", {
    payload: input,
  });
  if (error) return res.status(400).json({ error: error.message });
  if (data.created && input.visibility === "circle")
    waitUntil(
      notifyFriends(auth.user.id, input.id).catch(() =>
        console.error("Push delivery failed for entry", input.id),
      ),
    );
  return res.status(data.created ? 201 : 200).json(data);
}
