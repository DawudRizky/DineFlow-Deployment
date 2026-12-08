import { type DemoMenuKey } from "./demo-menu";
import { PublicAssetStorage } from "../src/core/asset-storage";
// Original vector illustrations generated only by the explicit development seed.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
const frame = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="glaze" x2="0" y2="1"><stop stop-color="#f6d69a"/><stop offset="1" stop-color="#af6530"/></linearGradient></defs><ellipse cx="200" cy="244" rx="110" ry="13" fill="#744626" opacity=".1"/>${body}</svg>`;
const cup = (green: boolean) =>
  frame(
    `<ellipse cx="200" cy="231" rx="105" ry="13" fill="#ddd5bd"/><path d="M272 123Q337 111 322 164Q307 191 274 175" fill="none" stroke="#e9e7d9" stroke-width="18"/><path d="M111 108L128 204Q195 242 271 204L288 108Z" fill="#eeece0" stroke="#cec9b7" stroke-width="3"/><ellipse cx="200" cy="108" rx="89" ry="29" fill="${green ? "#7a9450" : "#82512f"}" stroke="#f6f1df" stroke-width="8"/><path d="M176 106Q201 78 225 108Q201 135 176 106M183 106Q201 92 218 108" fill="none" stroke="${green ? "#cad6a4" : "#ead7af"}" stroke-width="5"/><path d="M169 64Q150 45 166 29M213 61Q197 42 213 22" fill="none" stroke="#c5b796" stroke-width="4" opacity=".6"/>`,
  );
export async function seedAssets() {
  const croissant = await readFile(
    resolve(__dirname, "../../web/public/pastry.svg"),
    "utf8",
  );
  const illustrations: Record<DemoMenuKey, string> = {
    butter: croissant,
    almond: croissant.replace(
      "</svg>",
      '<g fill="#f5e5b8" stroke="#ceaa6a" stroke-width="2"><ellipse cx="154" cy="125" rx="7" ry="17" transform="rotate(35 154 125)"/><ellipse cx="197" cy="106" rx="7" ry="18" transform="rotate(-35 197 106)"/><ellipse cx="245" cy="133" rx="7" ry="17" transform="rotate(40 245 133)"/><ellipse cx="219" cy="163" rx="7" ry="18" transform="rotate(-25 219 163)"/></g></svg>',
    ),
    chocolat: frame(
      '<g transform="rotate(-12 200 155)"><rect x="95" y="84" width="210" height="143" rx="37" fill="url(#glaze)" stroke="#a36832" stroke-width="3"/><path d="M132 87Q110 161 137 223M181 84Q158 159 185 226M231 84Q213 161 237 227M276 92Q263 160 281 218" stroke="#b5793b" stroke-width="6" fill="none"/><path d="M115 203Q139 178 162 204M239 207Q262 183 282 205" stroke="#59352b" stroke-width="14" fill="none"/></g>',
    ),
    cinnamon: frame(
      '<ellipse cx="200" cy="169" rx="105" ry="77" fill="#a66834"/><ellipse cx="200" cy="151" rx="107" ry="78" fill="url(#glaze)"/><path d="M188 154C172 129 217 117 229 144C253 199 132 208 123 151C110 65 289 64 290 156" fill="none" stroke="#956032" stroke-width="16"/><path d="M133 114Q185 87 252 116M129 144Q199 123 273 151M146 181Q206 158 267 179" fill="none" stroke="#f9e8c7" stroke-width="10" stroke-linecap="round"/>',
    ),
    coffee: cup(false),
    matcha: cup(true),
  };
  const storage = new PublicAssetStorage();
  try {
    const keys = {} as Record<DemoMenuKey, string>;
    let index = 0;
    for (const [name, svg] of Object.entries(illustrations)) {
      const key = `demo-${++index}.webp`;
      await storage.put(
        key,
        await sharp(Buffer.from(svg))
          .resize(640, 480)
          .webp({ quality: 90 })
          .toBuffer(),
      );
      keys[name as DemoMenuKey] = key;
    }
    return keys;
  } finally {
    storage.close();
  }
}
