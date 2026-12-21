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
  "email-top": { h: 96, items: [["brush", 36, 50, 66, -14], ["sparkle", 88, 26, 28, 0], ["star", 132, 40, 44, 10], ["drop", 176, 66, 30, 0], ["squiggle", 224, 58, 54, -6], ["palette", 298, 46, 62, 8], ["smiley", 362, 64, 34, -8], ["spiral", 400, 32, 40, 0], ["cloud", 462, 54, 60, 6], ["sparkle", 512, 22, 24, 20], ["sun", 560, 46, 52, 0]] },
  "email-bottom": { h: 96, items: [["heart", 40, 46, 46, 12], ["leaf", 92, 62, 40, -20], ["dots", 140, 34, 36, 0], ["pencil", 196, 52, 54, 20], ["envelope", 254, 34, 38, -10], ["eye", 312, 56, 60, -8], ["rainbow", 376, 40, 46, 0], ["zigzag", 428, 62, 46, -4], ["flower", 486, 44, 58, -6], ["triangle", 530, 72, 28, 14], ["moon", 566, 40, 42, 18]] },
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
