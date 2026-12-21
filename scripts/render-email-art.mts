/**
 * Draws the doodle strips used in the newsletter into PNGs (email apps can't show live SVG).
 * Re-run after changing doodles or colours:  pnpm render:email-art   (needs Google Chrome)
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { doodleBackground, doodleSvg, sprinkle, UNDERLINE, WOBBLE_DEFS } from "../shared/brand/doodles.ts";
import { theme } from "../shared/brand/theme.ts";

const out = new URL("../apps/worker/assets/", import.meta.url).pathname;
const tmp = mkdtempSync(join(tmpdir(), "art-"));
const W = theme.emailWidth;
/** Doodle x positions below are laid out for a 600px strip; spread them across the real width. */
const X = W / 600;

type P = [string, number, number, number, number]; // name, x px, y px, size, rotation
const strips: Record<string, { h: number; items: P[] }> = {
  "email-top": { h: 96, items: [["brush", 36, 50, 66, -14], ["sparkle", 88, 26, 28, 0], ["star", 132, 40, 44, 10], ["drop", 176, 66, 30, 0], ["squiggle", 224, 58, 54, -6], ["palette", 298, 46, 62, 8], ["smiley", 362, 64, 34, -8], ["spiral", 400, 32, 40, 0], ["cloud", 462, 54, 60, 6], ["sparkle", 512, 22, 24, 20], ["sun", 560, 46, 52, 0]] },
  "email-bottom": { h: 96, items: [["heart", 40, 46, 46, 12], ["leaf", 92, 62, 40, -20], ["dots", 140, 34, 36, 0], ["pencil", 196, 52, 54, 20], ["envelope", 254, 34, 38, -10], ["eye", 312, 56, 60, -8], ["rainbow", 376, 40, 46, 0], ["zigzag", 428, 62, 46, -4], ["flower", 486, 44, 58, -6], ["triangle", 530, 72, 28, 14], ["moon", 566, 40, 42, 18]] },
};

const chrome = ["google-chrome", "chromium", "chromium-browser"].find((b) => { try { execFileSync("which", [b]); return true; } catch { return false; } });
if (!chrome) throw new Error("Needs Google Chrome or Chromium to render the PNGs.");

for (const [name, s] of Object.entries(strips)) {
  const svgs = s.items.map(([n, x, y, size, r]) => doodleSvg(n, { style: `position:absolute;left:${x * X - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;transform:rotate(${r}deg);overflow:visible` })).join("");
  const html = `<!DOCTYPE html><html><body style="margin:0;background:transparent"><div style="position:relative;width:${W}px;height:${s.h}px;overflow:hidden">${WOBBLE_DEFS}${svgs}</div></body></html>`;
  const file = join(tmp, `${name}.html`);
  writeFileSync(file, html);
  execFileSync(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--default-background-color=00000000", `--window-size=${W},${s.h}`, `--screenshot=${join(out, `${name}.png`)}`, `file://${file}`], { stdio: "ignore" });
  console.log(`wrote apps/worker/assets/${name}.png`);
}

// Wallpaper tile behind the newsletter (shows in the margins on desktop), like the website's doodle background.
// 600x600 CSS px, drawn at 2x; doodles stay inside their cell so the tile repeats without cut-offs.
{
  const T = 600, N = 5, cell = T / N;
  const names = ["brush", "sparkle", "star", "drop", "squiggle", "palette", "smiley", "spiral", "cloud", "sun", "heart", "leaf", "dots", "pencil", "envelope", "eye", "rainbow", "zigzag", "flower", "triangle", "moon"];
  let seed = 11;
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  // Every doodle once per tile (then a few repeats), shuffled, so the pattern doesn't look stamped.
  const order = [...names, ...names].slice(0, N * N).map((n) => [rand(), n] as const).sort((p, q) => p[0] - q[0]).map(([, n]) => n);
  const items: string[] = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const size = Math.round(34 + rand() * 20);
    const x = c * cell + size / 2 + 8 + rand() * (cell - size - 16);
    const y = r * cell + size / 2 + 8 + rand() * (cell - size - 16);
    const name = order[(r * N + c) % order.length]!;
    items.push(doodleSvg(name, { style: `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;transform:rotate(${Math.round(rand() * 40 - 20)}deg);overflow:visible` }));
  }
  const html = `<!DOCTYPE html><html><body style="margin:0;background:${theme.colors.paper}"><div style="position:relative;width:${T}px;height:${T}px;overflow:hidden;opacity:.5">${WOBBLE_DEFS}${items.join("")}</div></body></html>`;
  const file = join(tmp, "email-wallpaper.html");
  writeFileSync(file, html);
  execFileSync(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", `--window-size=${T},${T}`, `--screenshot=${join(out, "email-wallpaper.png")}`, `file://${file}`], { stdio: "ignore" });
  console.log("wrote apps/worker/assets/email-wallpaper.png");
}

// Share preview image (Instagram/iMessage/Slack link previews, search results): 1200x630.
{
  const C = theme.colors;
  const html = `<!DOCTYPE html><html><head><link href="${theme.fonts.googleHref}" rel="stylesheet"><style>
  body{margin:0;width:1200px;height:630px;background:${C.paper};position:relative;overflow:hidden;font-family:${theme.fonts.body}}
  .doodles{position:absolute;inset:0}.doodles svg{position:absolute;width:var(--s);height:var(--s);transform:rotate(var(--r));overflow:visible}
  .card{position:absolute;left:230px;top:150px;width:740px;padding:40px 48px;background:#fff;border:3px solid ${C.ink};border-radius:28px;box-shadow:9px 9px 0 ${C.ink}}
  h1{font:700 82px/1 ${theme.fonts.hand};margin:0 0 6px;color:${C.ink}}.under{display:block;width:300px;height:22px;margin:0 0 18px}
  p{font-size:28px;line-height:1.35;margin:0;color:${C.ink}}</style></head><body>
  ${doodleBackground(sprinkle(10, 6, 11))}<div class="card"><h1>${theme.productName}</h1>${UNDERLINE}<p>Open calls for visual artists in your city, every week.</p></div></body></html>`;
  const file = join(tmp, "og.html");
  writeFileSync(file, html);
  execFileSync(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--virtual-time-budget=3000", "--window-size=1200,630", `--screenshot=${join(out, "og.png")}`, `file://${file}`], { stdio: "ignore" });
  console.log("wrote apps/worker/assets/og.png");
}
