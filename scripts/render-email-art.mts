/**
 * Draws the doodle strips used in the newsletter into PNGs (email apps can't show live SVG).
 * Re-run after changing doodles or colours:  pnpm render:email-art   (needs Google Chrome)
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { doodleSvg, WOBBLE_DEFS } from "../shared/brand/doodles.ts";
import { theme } from "../shared/brand/theme.ts";

const out = new URL("../apps/worker/assets/", import.meta.url).pathname;
const tmp = mkdtempSync(join(tmpdir(), "art-"));
const W = 600;

type P = [string, number, number, number, number]; // name, x px, y px, size, rotation
const strips: Record<string, { h: number; items: P[] }> = {
  "email-top": { h: 96, items: [["brush", 40, 50, 70, -14], ["star", 130, 34, 46, 10], ["squiggle", 210, 62, 60, -6], ["palette", 300, 46, 66, 8], ["spiral", 380, 40, 48, 0], ["cloud", 460, 52, 64, 6], ["sun", 556, 42, 54, 0]] },
  "email-bottom": { h: 96, items: [["heart", 46, 46, 50, 12], ["dots", 120, 58, 44, 0], ["pencil", 200, 48, 58, 20], ["eye", 300, 50, 66, -8], ["zigzag", 390, 54, 52, -4], ["flower", 470, 46, 64, -6], ["moon", 556, 50, 46, 18]] },
};

const chrome = ["google-chrome", "chromium", "chromium-browser"].find((b) => { try { execFileSync("which", [b]); return true; } catch { return false; } });
if (!chrome) throw new Error("Needs Google Chrome or Chromium to render the PNGs.");

for (const [name, s] of Object.entries(strips)) {
  const svgs = s.items.map(([n, x, y, size, r]) => doodleSvg(n, { style: `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;transform:rotate(${r}deg);overflow:visible` })).join("");
  const html = `<!DOCTYPE html><html><body style="margin:0;background:${theme.colors.paper}"><div style="position:relative;width:${W}px;height:${s.h}px;overflow:hidden">${WOBBLE_DEFS}${svgs}</div></body></html>`;
  const file = join(tmp, `${name}.html`);
  writeFileSync(file, html);
  execFileSync(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", `--window-size=${W},${s.h}`, `--screenshot=${join(out, `${name}.png`)}`, `file://${file}`], { stdio: "ignore" });
  console.log(`wrote apps/worker/assets/${name}.png`);
}
