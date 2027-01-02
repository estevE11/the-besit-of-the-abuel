import sharp from "sharp";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
for (const size of [192, 512])
  await sharp("public/icon.svg")
    .resize(size, size)
    .png()
    .toFile(`public/icon-${size}.png`);
await sharp("public/icon.svg")
  .resize(512, 512)
  .png()
  .toFile("public/icon-maskable.png");
// Android's status-bar badge uses alpha only: no app-icon background.
await sharp("public/icon-notification-badge.svg")
  .resize(96, 96)
  .png()
  .toFile("public/icon-notification-badge.png");
if (process.argv.includes("--stamp")) {
  const index = await readFile("dist/index.html", "utf8");
  const sw = await readFile("public/sw.js", "utf8");
  const badge = await readFile("public/icon-notification-badge.png");
  const hash = createHash("sha256")
    .update(index)
    .update(sw)
    .update(badge)
    .digest("hex")
    .slice(0, 12);
  await writeFile("dist/sw.js", sw.replace("__BUILD_ID__", hash));
}
