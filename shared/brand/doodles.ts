/**
 * Hand-drawn doodles, drawn on a 100x100 grid. Each has ink lines and, optionally, an offset
 * splash of colour behind them (like a risograph print). Rendered as plain SVG on the server,
 * so pages need no JavaScript to show them.
 *
 * To add a doodle: add an entry to DOODLES, then place it in SCATTER.
 */
import { theme } from "./theme";

const C = theme.colors;

interface Doodle {
  lines: string[];
  fill?: [path: string, color: string];
  dots?: [x: number, y: number, color: string][];
  fat?: boolean; // thick strokes, for dot clusters
}

export const DOODLES: Record<string, Doodle> = {
  star: { fill: ["M50 12 L60 38 L88 40 L66 58 L74 86 L50 70 L26 86 L34 58 L12 40 L40 38 Z", C.sun], lines: ["M50 12 L60 38 L88 40 L66 58 L74 86 L50 70 L26 86 L34 58 L12 40 L40 38 Z"] },
  heart: { fill: ["M50 82 C20 62 12 44 22 30 C32 18 46 22 50 34 C54 22 68 18 78 30 C88 44 80 62 50 82 Z", C.coral], lines: ["M50 82 C20 62 12 44 22 30 C32 18 46 22 50 34 C54 22 68 18 78 30 C88 44 80 62 50 82 Z"] },
  spiral: { lines: ["M50 50 c4 0 6 -4 4 -8 c-3 -6 -12 -5 -14 2 c-3 9 6 17 15 15 c12 -3 15 -18 7 -27 c-10 -11 -29 -8 -34 6 c-6 16 6 32 23 32"] },
  squiggle: { lines: ["M8 60 C18 40 28 80 38 60 S58 40 68 60 S88 80 94 58"] },
  loops: { lines: ["M8 55 c8 -22 22 -22 16 0 c-6 22 14 22 20 0 c6 -22 22 -22 16 0 c-6 22 14 22 20 0"] },
  sun: { fill: ["M50 34 a16 16 0 1 0 0.1 0 Z", C.sun], lines: ["M50 34 a16 16 0 1 0 0.1 0", "M50 8 L50 20", "M50 80 L50 92", "M8 50 L20 50", "M80 50 L92 50", "M21 21 L29 29", "M71 71 L79 79", "M79 21 L71 29", "M29 71 L21 79"] },
  flower: { fill: ["M50 50 m-24 0 a24 24 0 1 0 48 0 a24 24 0 1 0 -48 0", C.lilac], lines: ["M50 40 C40 18 60 18 50 40", "M58 46 C80 36 82 56 58 54", "M55 60 C68 80 50 86 48 62", "M43 59 C28 78 18 62 41 54", "M41 45 C22 34 34 18 47 40", "M50 52 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0", "M50 62 C52 76 48 86 50 96"] },
  pencil: { fill: ["M20 80 L70 30 L82 42 L32 92 Z", C.sun], lines: ["M20 80 L70 30 L82 42 L32 92 Z", "M20 80 L13 97 L32 92", "M63 37 L75 49", "M16 90 L22 94"] },
  brush: { fill: ["M44 56 C36 54 26 62 24 74 C22 84 18 88 12 90 C26 92 40 86 46 74 C48 68 48 62 44 56 Z", C.coral], lines: ["M44 56 C36 54 26 62 24 74 C22 84 18 88 12 90 C26 92 40 86 46 74 C48 68 48 62 44 56 Z", "M50 52 L86 14", "M42 50 L52 60", "M80 14 L90 22"] },
  palette: { lines: ["M50 14 C24 14 10 34 12 54 C14 76 34 88 52 86 C62 85 60 74 66 70 C74 66 88 72 88 52 C88 30 72 14 50 14 Z", "M64 54 m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0"], dots: [[34, 34, C.coral], [52, 28, C.sun], [30, 56, C.sky], [42, 72, C.mint]] },
  eye: { fill: ["M50 40 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0", C.sky], lines: ["M10 50 C30 24 70 24 90 50 C70 76 30 76 10 50 Z", "M50 50 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0", "M50 50 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0"] },
  zigzag: { lines: ["M8 68 L22 38 L36 68 L50 38 L64 68 L78 38 L92 68"] },
  cloud: { fill: ["M24 66 C12 66 12 48 24 48 C24 34 42 30 48 40 C54 28 74 30 74 46 C88 46 88 66 74 66 Z", C.sky], lines: ["M24 66 C12 66 12 48 24 48 C24 34 42 30 48 40 C54 28 74 30 74 46 C88 46 88 66 74 66 Z"] },
  moon: { fill: ["M60 18 C40 22 30 40 34 58 C38 76 56 86 74 80 C58 78 46 64 46 48 C46 34 52 24 60 18 Z", C.sun], lines: ["M60 18 C40 22 30 40 34 58 C38 76 56 86 74 80 C58 78 46 64 46 48 C46 34 52 24 60 18 Z"] },
  frame: { fill: ["M30 32 L70 32 L70 68 L30 68 Z", C.mint], lines: ["M20 24 L80 24 L80 76 L20 76 Z", "M28 32 L72 32 L72 68 L28 68 Z", "M30 64 L44 48 L54 58 L62 50 L71 64", "M60 40 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0"] },
  dots: { lines: ["M20 50 l0.1 0", "M50 40 l0.1 0", "M80 55 l0.1 0", "M35 70 l0.1 0", "M65 72 l0.1 0"], fat: true },
  scribble: { lines: ["M14 60 C20 30 40 70 46 40 C52 18 60 74 70 46 C76 30 86 56 90 40"] },
  asterisk: { lines: ["M50 20 L50 80", "M24 35 L76 65", "M76 35 L24 65"] },
  sparkle: { fill: ["M50 14 C54 40 60 46 86 50 C60 54 54 60 50 86 C46 60 40 54 14 50 C40 46 46 40 50 14 Z", C.sun], lines: ["M50 14 C54 40 60 46 86 50 C60 54 54 60 50 86 C46 60 40 54 14 50 C40 46 46 40 50 14 Z"] },
  smiley: { fill: ["M50 18 a32 32 0 1 0 0.1 0 Z", C.sun], lines: ["M50 18 a32 32 0 1 0 0.1 0", "M40 42 l0.1 0", "M60 42 l0.1 0", "M36 58 C42 70 58 70 64 58"] },
  leaf: { fill: ["M20 80 C20 40 50 20 82 18 C80 50 60 80 20 80 Z", C.mint], lines: ["M20 80 C20 40 50 20 82 18 C80 50 60 80 20 80 Z", "M20 80 L66 34", "M40 60 L40 48", "M52 48 L62 48"] },
  bulb: { fill: ["M50 16 C32 16 24 32 28 46 C32 56 40 60 40 70 L60 70 C60 60 68 56 72 46 C76 32 68 16 50 16 Z", C.sun], lines: ["M50 16 C32 16 24 32 28 46 C32 56 40 60 40 70 L60 70 C60 60 68 56 72 46 C76 32 68 16 50 16 Z", "M42 78 L58 78", "M44 86 L56 86"] },
  envelope: { fill: ["M16 30 L84 30 L84 74 L16 74 Z", C.lilac], lines: ["M16 30 L84 30 L84 74 L16 74 Z", "M16 30 L50 56 L84 30"] },
  tube: { fill: ["M30 20 L70 20 L64 74 L36 74 Z", C.sky], lines: ["M30 20 L70 20 L64 74 L36 74 Z", "M42 74 L58 74 L58 88 L42 88 Z", "M34 30 L66 30"] },
  rainbow: { fill: ["M14 74 A36 36 0 0 1 86 74 Z", C.coral], lines: ["M14 74 A36 36 0 0 1 86 74", "M26 74 A24 24 0 0 1 74 74", "M38 74 A12 12 0 0 1 62 74"] },
  drop: { fill: ["M50 14 C40 34 28 48 28 62 C28 76 38 86 50 86 C62 86 72 76 72 62 C72 48 60 34 50 14 Z", C.sky], lines: ["M50 14 C40 34 28 48 28 62 C28 76 38 86 50 86 C62 86 72 76 72 62 C72 48 60 34 50 14 Z", "M40 64 C40 72 46 76 52 76"] },
  mug: { fill: ["M24 34 L68 34 L64 82 L28 82 Z", C.coral], lines: ["M24 34 L68 34 L64 82 L28 82 Z", "M68 44 C84 44 84 66 66 66", "M38 26 C34 20 42 16 38 10", "M52 26 C48 20 56 16 52 10"] },
  triangle: { fill: ["M50 18 L86 80 L14 80 Z", C.mint], lines: ["M50 18 L86 80 L14 80 Z"] },
  circle: { lines: ["M50 18 C72 18 84 34 82 52 C80 72 62 84 44 82 C26 80 16 64 18 48 C20 30 36 20 54 22"] },
};

/** [doodle, left %, top %, size px, rotation deg, hide on phones] */
export type Placement = [name: keyof typeof DOODLES & string, x: number, y: number, size: number, rot: number, far?: boolean];

/** Small seeded random generator, so the doodles land in the same spots on every page load. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sprinkle doodles over the whole page: one per cell of a grid, nudged randomly inside its cell,
 * with a random doodle, size and tilt. The panel sits on top and covers the middle; everything
 * around it (wide screens included) stays filled. Every other doodle is hidden on phones.
 */
export function sprinkle(cols = 11, rows = 8, seed = 7): Placement[] {
  const rand = seeded(seed);
  const names = Object.keys(DOODLES);
  const out: Placement[] = [];
  let last = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let name = names[Math.floor(rand() * names.length)]!;
      if (name === last) name = names[(names.indexOf(name) + 3) % names.length]!;
      last = name;
      const x = ((c + 0.2 + rand() * 0.6) / cols) * 100;
      const y = ((r + 0.2 + rand() * 0.6) / rows) * 100;
      const size = Math.round(40 + rand() * 46);
      const rot = Math.round(rand() * 40 - 20);
      out.push([name, +x.toFixed(1), +y.toFixed(1), size, rot, (r + c) % 2 === 1]);
    }
  }
  return out;
}

/** The doodle wallpaper used behind every page. */
export const SCATTER: Placement[] = sprinkle();

/** One doodle as an <svg>. `style` positions it; `cls` adds classes. */
export function doodleSvg(name: string, opts: { style?: string; cls?: string; strokeWidth?: number } = {}): string {
  const d = DOODLES[name];
  if (!d) return "";
  const sw = d.fat ? 7 : (opts.strokeWidth ?? 2.4);
  const fill = d.fill ? `<path d="${d.fill[0]}" fill="${d.fill[1]}" transform="translate(6 6)"/>` : "";
  const dots = (d.dots ?? []).map(([cx, cy, c]) => `<circle cx="${cx + 3}" cy="${cy + 3}" r="6" fill="${c}"/>`).join("");
  const lines = `<g fill="none" stroke="${C.ink}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" filter="url(#wob)">${d.lines.map((p) => `<path d="${p}"/>`).join("")}</g>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"${opts.cls ? ` class="${opts.cls}"` : ""}${opts.style ? ` style="${opts.style}"` : ""}>${fill}${dots}${lines}</svg>`;
}

/** The wobble filter that makes lines look hand-drawn. Include once per page. */
export const WOBBLE_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="wob"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="2.6"/></filter></svg>`;

/** Full-page doodle background (fixed behind the content). */
export function doodleBackground(placements: Placement[] = SCATTER): string {
  return `<div class="doodles" aria-hidden="true">${WOBBLE_DEFS}${placements
    .map(([n, x, y, s, r, far]) =>
      doodleSvg(n, { cls: far ? "far" : "", style: `left:calc(${x}% - ${s / 2}px);top:calc(${y}% - ${s / 2}px);--s:${s}px;--r:${r}deg` }),
    )
    .join("")}</div>`;
}

/** The coral scribble under titles. */
export const UNDERLINE = `<svg class="under" viewBox="0 0 230 16" aria-hidden="true"><path d="M3 10 C40 2 70 14 110 8 S180 4 227 9" fill="none" stroke="${C.coral}" stroke-width="5" stroke-linecap="round"/></svg>`;
