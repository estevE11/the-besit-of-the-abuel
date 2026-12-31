import type { VercelRequest, VercelResponse } from "./_lib/types.js";
import { authenticate, adminClient } from "./_lib/auth.js";
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "DELETE") {
    res.setHeader("Allow", "DELETE");
    return res.status(405).end();
  }
  const auth = await authenticate(req, res);
  if (!auth) return;
  const admin = adminClient();
  // Storage objects must be removed before deleting their owner in Supabase Auth.
  for (;;) {
    const { data, error } = await admin.storage
      .from("entry-photos")
      .list(auth.user.id, { limit: 100 });
    if (error)
      return res
        .status(500)
        .json({ error: "Could not remove your photos. Please try again." });
    if (!data?.length) break;
    const result = await admin.storage
      .from("entry-photos")
      .remove(data.map((file) => `${auth.user.id}/${file.name}`));
    if (result.error)
      return res
        .status(500)
        .json({ error: "Could not remove your photos. Please try again." });
  }
  const { error } = await admin.auth.admin.deleteUser(auth.user.id);
  if (error)
    return res
      .status(500)
      .json({ error: "Could not delete the account. Please try again." });
  return res.status(200).json({ ok: true });
}
