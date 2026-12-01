import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "data", "ejemplos-b64.json");
const destDir = path.join(root, "img", "ejemplos");
if (!fs.existsSync(src)) process.exit(0);
const data = JSON.parse(fs.readFileSync(src, "utf8"));
fs.mkdirSync(destDir, { recursive: true });
for (const [name, b64] of Object.entries(data)) {
  if (!name.endsWith(".webp")) continue;
  const dest = path.join(destDir, name);
  const buf = Buffer.from(b64, "base64");
  if (fs.existsSync(dest) && fs.statSync(dest).size === buf.length) continue;
  fs.writeFileSync(dest, buf);
  console.log("wrote", path.relative(root, dest), buf.length, "bytes");
}
