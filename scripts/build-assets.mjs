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
if (process.argv.includes("--stamp")) {
  const index = await readFile("dist/index.html", "utf8");
  const hash = createHash("sha256").update(index).digest("hex").slice(0, 12);
  const sw = await readFile("public/sw.js", "utf8");
  await writeFile("dist/sw.js", sw.replace("__BUILD_ID__", hash));
}
