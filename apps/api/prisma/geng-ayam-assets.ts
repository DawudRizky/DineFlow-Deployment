import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
import { uploadDirectory } from "../src/core/storage";
const escape = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
/** Original demo cards, not an imitation of the official logo/product photography. */
export function gengAyamCard(title: string, subtitle = "ILUSTRASI DATA UJI") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><rect width="800" height="500" rx="32" fill="#E11D2E"/><circle cx="400" cy="140" r="76" fill="#FDE047"/><text x="400" y="164" text-anchor="middle" font-family="sans-serif" font-size="64" font-weight="bold" fill="#991B1B">GA</text><text x="400" y="294" text-anchor="middle" font-family="sans-serif" font-size="38" font-weight="bold" fill="white">${escape(title)}</text><text x="400" y="354" text-anchor="middle" font-family="sans-serif" font-size="25" fill="#FDE047">Satu Nusa Satu Rasa</text><text x="400" y="430" text-anchor="middle" font-family="sans-serif" font-size="22" fill="white">${escape(subtitle)}</text></svg>`;
}
export async function gengAyamAsset(
  organizationId: string,
  outletId: string,
  svg: string,
) {
  const buffer = await sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer();
  const digest = createHash("sha256").update(buffer).digest("hex");
  const key = `geng-ayam-demo-${organizationId}-${outletId}-${digest}.webp`;
  const dir = uploadDirectory();
  await mkdir(dir, { recursive: true });
  try {
    await writeFile(resolve(dir, key), buffer, { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    if (!(await readFile(resolve(dir, key))).equals(buffer))
      throw new Error("Existing demo asset differs; no file overwritten");
  }
  return key;
}
