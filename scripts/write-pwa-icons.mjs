import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Minimal valid 1×1 PNG (green pixel) — manifest icons; replace with branded assets if needed. */
const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAEggJ/l2Q0wQAAAABJRU5ErkJggg==";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "..", "public", "icons");
fs.mkdirSync(outDir, { recursive: true });
const buf = Buffer.from(PNG_BASE64, "base64");
for (const name of ["icon-192.png", "icon-512.png"]) {
  fs.writeFileSync(path.join(outDir, name), buf);
}
console.log("Wrote PWA placeholder icons to public/icons/");
