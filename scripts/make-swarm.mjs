#!/usr/bin/env node
// Builds docs/swarm-it.svg: the "SWARM IT." caption card near the top of the README.
//   node scripts/make-swarm.mjs            write docs/swarm-it.svg
//   node scripts/make-swarm.mjs --check    exit 1 if docs/swarm-it.svg is stale
// Original, text-only artwork: no photo, frame, likeness, logo or platform branding. The quote is the one the
// README opens with. The joke: sub-agent dots fan out of the period. Static SVG with a small CSS pulse on the dots,
// switched off under prefers-reduced-motion. Deterministic: same script = same file, byte for byte.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "docs/swarm-it.svg");
const QUOTE = "When I say swarm it, it means sub agents out the wazoo. Bang, bang, bang. Everybody's in line.";
const WHO = "— xQc on stream, Dec 11, 2026";
// two caption lines, split after the first sentence, like stream subtitles
const QUOTE_LINES = (([a, ...b]) => [`“${a}`, `${b.join(" ")}”`])(QUOTE.split(/(?<=\.) /));

const W = 860, H = 330;
const C = { bg: "#141413", bg2: "#1d1a18", border: "#3a3936", accent: "#d97757", hot: "#eb8f6a", text: "#ffffff", dim: "#b5b2ab", faint: "#8a8781" };
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const n = (v) => +v.toFixed(1);

// "SWARM IT." is set in the heaviest face the viewer has; textLength pins its width so the layout never shifts
const DISPLAY = `Impact,Haettenschweiler,"Arial Black","Franklin Gothic Heavy","Helvetica Neue",Lato,"DejaVu Sans",sans-serif`;
const SANS = `system-ui,-apple-system,"Segoe UI",Helvetica,Arial,"Liberation Sans","DejaVu Sans",sans-serif`;
const TX = 58, TY = 150, TS = 116, TL = 492; // title x, baseline, size, width
const TILT = -4, PIVOT = [TX + TL / 2, TY - TS / 3];

// sub-agent dots: rays out of the period, in the same tilted frame as the text
const O = [TX + TL - 8, TY - 12]; // the period
const rays = [
  { a: -40, d: [62, 106, 146] },
  { a: -20, d: [74, 120, 166, 210] },
  { a: -2, d: [58, 108, 160, 212, 262] },
  { a: 16, d: [70, 116, 160, 202] },
];
const R = [8, 7, 6, 5, 4];
const dots = [], lines = [];
let k = 0;
for (const ray of rays) {
  const rad = (ray.a * Math.PI) / 180;
  const pt = (d) => [O[0] + d * Math.cos(rad), O[1] + d * Math.sin(rad)];
  const end = pt(ray.d[ray.d.length - 1]);
  lines.push(`<line x1="${n(O[0])}" y1="${n(O[1])}" x2="${n(end[0])}" y2="${n(end[1])}"/>`);
  ray.d.forEach((d, i) => {
    const [x, y] = pt(d);
    const fill = (i + k) % 3 === 0 ? C.text : C.accent;
    dots.push(`<circle class="p${k % 6}" cx="${n(x)}" cy="${n(y)}" r="${R[i]}" fill="${fill}"/>`);
    k++;
  });
}

const css = [
  `.title{font-family:${DISPLAY};font-weight:900;font-size:${TS}px;letter-spacing:1px}`,
  `.sans{font-family:${SANS}}`,
  `.ray{stroke:${C.accent};stroke-opacity:.45;stroke-width:1.6;stroke-dasharray:2 7;stroke-linecap:round}`,
  `@keyframes pulse{0%,100%{opacity:1}50%{opacity:.35}}`,
  ...Array.from({ length: 6 }, (_, i) => `.p${i}{animation:pulse 2.4s ease-in-out ${(i * 0.4).toFixed(1)}s infinite}`),
  `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`,
];

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">SWARM IT.</title>
<desc id="d">${esc(`A caption card: "SWARM IT." in huge letters with little sub-agent dots fanning out of the period. Quote: "${QUOTE}" ${WHO}. Unofficial fan project.`)}</desc>
<style>
${css.join("\n")}
</style>
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.bg2}"/><stop offset="1" stop-color="${C.bg}"/></linearGradient>
<radialGradient id="glow" cx="${n(O[0] + 120)}" cy="${n(O[1] - 10)}" r="260" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.accent}" stop-opacity=".22"/><stop offset="1" stop-color="${C.accent}" stop-opacity="0"/></radialGradient>
<clipPath id="card"><rect width="${W}" height="${H}" rx="16"/></clipPath>
</defs>
<g clip-path="url(#card)">
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<rect width="${W}" height="${H}" fill="url(#glow)"/>
<g transform="rotate(${TILT} ${n(PIVOT[0])} ${n(PIVOT[1])})">
<g class="ray">${lines.join("")}</g>
${dots.join("\n")}
<text class="title" x="${TX + 6}" y="${TY + 7}" textLength="${TL}" lengthAdjust="spacingAndGlyphs" fill="${C.accent}">SWARM IT.</text>
<text class="title" x="${TX}" y="${TY}" textLength="${TL}" lengthAdjust="spacingAndGlyphs" fill="${C.text}" stroke="${C.bg}" stroke-width="7" stroke-linejoin="round" paint-order="stroke">SWARM IT.</text>
</g>
<rect x="${TX - 4}" y="204" width="${W - 2 * TX + 8}" height="68" rx="10" fill="#000" fill-opacity=".72"/>
${QUOTE_LINES.map((l, i) => `<text class="sans" x="${W / 2}" y="${231 + i * 26}" text-anchor="middle" fill="${C.text}" font-size="18" font-weight="600">${esc(l)}</text>`).join("\n")}
<text class="sans" x="${TX}" y="306" fill="${C.dim}" font-size="15" font-style="italic">${esc(WHO)}</text>
<text class="sans" x="${W - TX}" y="306" text-anchor="end" fill="${C.faint}" font-size="12" letter-spacing="1.5">UNOFFICIAL FAN PROJECT</text>
</g>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" fill="none" stroke="${C.border}"/>
</svg>
`;
if (process.argv.includes("--check")) {
  const current = existsSync(OUT) ? readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") : "";
  if (current !== svg) { console.error(`make-swarm: ${OUT.slice(ROOT.length + 1)} is stale; run node scripts/make-swarm.mjs`); process.exit(1); }
  console.log("make-swarm: docs/swarm-it.svg is up to date");
  process.exit(0);
}
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, svg);
console.log(`make-swarm: wrote ${OUT.slice(ROOT.length + 1)} (${W}x${H}, ${Buffer.byteLength(svg)} bytes)`);
