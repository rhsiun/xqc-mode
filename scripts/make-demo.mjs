#!/usr/bin/env node
// Builds docs/demo.svg: the animated terminal demo at the top of the README.
//   node scripts/make-demo.mjs            write docs/demo.svg
//   node scripts/make-demo.mjs --check    exit 1 if docs/demo.svg is stale (the tests run this)
// The demo is honest: every output line is produced here by the real engine, and the script checks that the CLI
// prints exactly the same thing for the command shown. Same engine + same script = same file, byte for byte.
// Pure SVG + CSS (GitHub renders README SVGs through <img>: CSS animation works, scripts and web fonts do not).
// With prefers-reduced-motion the animation is off and the final frame shows statically.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { rewrite, unxqc } from "../skills/xqc-mode/scripts/xqc.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "skills/xqc-mode/scripts/xqc.mjs");
const OUT = join(ROOT, "docs/demo.svg");
const RUN = "npx github:rhsiun/xqc-mode";

// ---------- the two scenes (real commands, real output) ----------
const P1 = "fix the login bug in src/auth.ts. don't touch the tests.";
const P2 = "okay buddy. add a dark mode toggle to settings. don't touch the color tokens. swarm it, up to 8 agents. don't overcook it and make no mistakes.";
const scenes = [
  {
    args: ["-l", "rage", P1],
    output: rewrite(P1, { level: "rage" }), // no seed: the CLI's default seed is a hash of text + level
    hot: ["Don't overcook it.", "SWARM IT.", "Swarm all that.", "Up to 20 agents."],
    head: [],
    typeMs: 30,
  },
  {
    args: ["--reverse", P2],
    output: unxqc(P2),
    hot: ["max 8 agents."],
    head: ["Tasks:", "Constraints:", "Limits:", "Working rules (decoded from slang):"],
    typeMs: 22,
  },
];
for (const s of scenes) {
  for (const p of s.hot) if (!s.output.includes(p)) console.warn(`make-demo: "${p}" is not in the output any more, so it is not highlighted`);
  const cli = execFileSync(process.execPath, [CLI, ...s.args], { encoding: "utf8" }).replace(/\r?\n$/, "");
  if (cli !== s.output) throw new Error(`make-demo: CLI output differs from the engine for: xqc ${s.args.join(" ")}`);
}

// ---------- layout ----------
const W = 860, FS = 14, CW = 8.4, LH = 21; // CW = 0.6em; every line gets textLength so any monospace font lines up
const PADX = 20, TOP = 40, PADY = 20;
const COLS = Math.floor((W - 2 * PADX) / CW); // terminal width for the typed command (hard wrap, like a terminal)
const WRAP = 80; // output is word-wrapped here
const C = {
  bg: "#0d1117", bar: "#161b22", border: "#30363d", text: "#c9d1d9", dim: "#8b949e", cmd: "#e6edf3",
  prompt: "#3fb950", flag: "#d2a8ff", str: "#a5d6ff", hot: "#ffa657", head: "#7ee787", cursor: "#c9d1d9",
};

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const shq = (a) => (/^[\w./:-]+$/.test(a) ? a : `"${a.replace(/(["\\$`])/g, "\\$1")}"`);

// A styled string is an array of {ch, cls}; lines are arrays of those.
const styled = (text, cls = "") => [...text].map((ch) => ({ ch, cls }));
function mark(chars, phrases, cls) {
  const text = chars.map((c) => c.ch).join("");
  for (const p of phrases) {
    const i = text.indexOf(p);
    if (i < 0) continue;
    for (let k = i; k < i + p.length; k++) chars[k].cls = cls;
  }
  return chars;
}
function wordWrap(chars, cols, hang = true) {
  // hanging indent for list items ("- x", "1. x") so wrapped rules stay readable
  const text = chars.map((c) => c.ch).join("");
  const indent = hang ? (/^(?:- |\d+\. )/.exec(text) || [""])[0].length : 0;
  const lines = [];
  let start = 0, first = true;
  while (start < chars.length) {
    const room = first ? cols : cols - indent;
    if (chars.length - start <= room) { lines.push({ chars: chars.slice(start), indent: first ? 0 : indent }); break; }
    let cut = text.lastIndexOf(" ", start + room);
    if (cut <= start) cut = start + room; // one very long word: hard break
    lines.push({ chars: chars.slice(start, cut), indent: first ? 0 : indent });
    start = text[cut] === " " ? cut + 1 : cut;
    first = false;
  }
  return lines;
}

// ---------- timeline (seconds) ----------
const rows = []; // {row, chars, indent, show, type?: {start, dur, from, n}}
const cursors = []; // {row, start, end, from, n, typeStart, dur}
let t = 0.7, row = 0;
const OUT_STEP = 0.08;
for (const [si, s] of scenes.entries()) {
  const cmd = [...styled("$ ", "p"), ...styled(RUN + " ", "c")];
  s.args.forEach((a, i) => {
    cmd.push(...styled(shq(a), a.startsWith("-") ? "f" : i === s.args.length - 1 ? "s" : "c"));
    if (i < s.args.length - 1) cmd.push(...styled(" ", "c"));
  });
  const cmdLines = wordWrap(cmd, COLS, false).map((l) => l.chars); // soft wrap at a space, no indent
  const promptAt = si === 0 ? 0 : t;
  if (si > 0) t += 0.5; // the prompt sits there a moment before typing starts
  cmdLines.forEach((chars, li) => {
    const skip = li === 0 ? 2 : 0; // "$ " is shown, not typed
    const n = chars.length - skip;
    const dur = (n * s.typeMs) / 1000;
    rows.push({ row, chars, indent: 0, show: li === 0 ? promptAt : t, type: { start: t, dur, from: skip, n } });
    const last = li === cmdLines.length - 1;
    cursors.push({ row, start: li === 0 ? promptAt : t, end: t + dur + (last ? 0.45 : 0), from: skip, n, typeStart: t, dur });
    t += dur;
    row++;
  });
  t += 0.45; // Enter
  for (const raw of s.output.split("\n")) {
    const chars = mark(mark(styled(raw), s.hot, "h"), s.head.filter((h) => raw.startsWith(h)), "k");
    for (const l of wordWrap(chars, WRAP)) {
      rows.push({ row, chars: l.chars, indent: l.indent, show: t });
      row++;
      t += OUT_STEP;
    }
  }
  t += si === 0 ? 2.6 : 0.3;
  row++; // blank line between commands
}
const FINAL = t; // last prompt with a blinking cursor
const T = Math.round((FINAL + 3.6) * 10) / 10; // loop length
const FADE = T - 0.5;
const H = TOP + PADY + (row + 1) * LH + PADY - 4;

// ---------- CSS animation helpers ----------
const pct = (s) => `${+Math.min(100, Math.max(0, (s / T) * 100)).toFixed(3)}%`;
const keyframes = [];
const kf = (body) => { keyframes.push(body); return `a${keyframes.length - 1}`; };
// visible from `at` until the loop fades out (fade is on the whole screen group)
const appear = (at) => kf(`0%,${pct(Math.max(0, at - 0.001))}{opacity:0}${pct(at)},100%{opacity:1}`);
const fadeOut = () => kf(`0%,${pct(FADE)}{opacity:1}100%{opacity:0}`);

// ---------- build ----------
const out = [];
const lineX = (indent) => PADX + indent * CW;
const lineY = (r) => TOP + PADY + r * LH + FS; // baseline
const clsColor = { "": C.text, p: C.prompt, c: C.cmd, f: C.flag, s: C.str, h: C.hot, k: C.head };
function textLine(r) {
  const runs = [];
  for (const c of r.chars) {
    if (runs.length && runs[runs.length - 1].cls === c.cls) runs[runs.length - 1].s += c.ch;
    else runs.push({ cls: c.cls, s: c.ch });
  }
  const body = runs.map((u) => (u.cls ? `<tspan class="${u.cls}">${esc(u.s)}</tspan>` : esc(u.s))).join("");
  const len = (r.chars.length * CW).toFixed(1);
  return `<text x="${lineX(r.indent)}" y="${lineY(r.row)}" textLength="${len}" lengthAdjust="spacing">${body}</text>`;
}

const css = [];
const anim = (name) => `animation:${name} ${T}s linear infinite`;
const screen = [];
for (const r of rows) {
  const name = r.show > 0 ? appear(r.show) : null;
  screen.push(name ? `<g style="${anim(name)}">${textLine(r)}</g>` : textLine(r));
  if (r.type) {
    // a background-colored cover over the not-yet-typed part, stepping right one character at a time
    const { start, dur, from, n } = r.type;
    const x0 = lineX(0) + from * CW;
    const coverW = n * CW + 2;
    const name2 = kf(
      `0%,${pct(start)}{opacity:1;transform:translateX(0);animation-timing-function:steps(${n},end)}` +
      `${pct(start + dur)}{opacity:1;transform:translateX(${(n * CW).toFixed(1)}px)}` +
      `${pct(start + dur + 0.001)},100%{opacity:0;transform:translateX(${(n * CW).toFixed(1)}px)}`,
    );
    screen.push(`<rect class="cover" x="${x0}" y="${lineY(r.row) - FS - 2}" width="${coverW.toFixed(1)}" height="${LH}" style="${anim(name2)}"/>`);
  }
}
for (const c of cursors) {
  const x0 = lineX(0) + c.from * CW;
  const end = (c.n * CW).toFixed(1);
  const name = kf(
    `0%,${pct(Math.max(0, c.start - 0.001))}{opacity:0;transform:translateX(0)}` +
    `${pct(c.start)},${pct(c.typeStart)}{opacity:1;transform:translateX(0);animation-timing-function:steps(${c.n},end)}` +
    `${pct(c.typeStart + c.dur)},${pct(c.end)}{opacity:1;transform:translateX(${end}px)}` +
    `${pct(c.end + 0.001)},100%{opacity:0;transform:translateX(${end}px)}`,
  );
  screen.push(`<rect class="cur" x="${x0}" y="${lineY(c.row) - FS + 1}" width="${CW}" height="${FS + 3}" style="${anim(name)}"/>`);
}
// final prompt: "$ " and a blinking cursor (this is also the reduced-motion end frame)
{
  const r = { row, chars: styled("$ ", "p"), indent: 0 };
  const name = appear(FINAL);
  screen.push(
    `<g style="${anim(name)}">${textLine(r)}` +
    `<rect class="cur blink" x="${lineX(0) + 2 * CW}" y="${lineY(row) - FS + 1}" width="${CW}" height="${FS + 3}"/></g>`,
  );
}

const fade = fadeOut();
css.push(
  `text{font-family:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,"Liberation Mono","DejaVu Sans Mono",monospace;font-size:${FS}px;fill:${C.text};white-space:pre}`,
  ...Object.entries(clsColor).filter(([k]) => k).map(([k, v]) => `.${k}{fill:${v}}`),
  `.k{font-weight:600}`,
  `.cover{fill:${C.bg}}.cur{fill:${C.cursor}}`,
  `.blink{animation:blink 1.1s steps(1,end) infinite}`,
  `@keyframes blink{0%{opacity:1}50%{opacity:0}}`,
  ...keyframes.map((k, i) => `@keyframes a${i}{${k}}`),
  `#screen{${anim(fade)}}`,
  `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`,
);
// base styles are the final frame: covers and typing cursors hidden, every line visible
css.push(`.cover,.cur{opacity:0}.blink{opacity:1}`);

const title = "xqc-mode: rage rewrite, then the reverse translator";
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title>
<desc id="d">${esc(`Terminal demo. $ ${RUN} ${scenes[0].args.map(shq).join(" ")} prints: ${scenes[0].output} Then $ ${RUN} ${scenes[1].args.map(shq).join(" ")} prints: ${scenes[1].output.replace(/\n/g, " ")}`)}</desc>
<style>
${css.join("\n")}
</style>
<defs><clipPath id="body"><rect x="1" y="${TOP}" width="${W - 2}" height="${H - TOP - 1}"/></clipPath></defs>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${C.bg}" stroke="${C.border}"/>
<path d="M0.5 ${TOP}V10.5a10 10 0 0 1 10-10h${W - 21}a10 10 0 0 1 10 10V${TOP}z" fill="${C.bar}"/>
<line x1="0.5" y1="${TOP}" x2="${W - 0.5}" y2="${TOP}" stroke="${C.border}"/>
<circle cx="22" cy="20" r="6" fill="#ff5f57"/><circle cx="42" cy="20" r="6" fill="#febc2e"/><circle cx="62" cy="20" r="6" fill="#28c840"/>
<text x="${W / 2}" y="25" text-anchor="middle" style="fill:${C.dim};font-size:13px">xqc-mode demo</text>
<g clip-path="url(#body)"><g id="screen">
${screen.join("\n")}
</g></g>
</svg>
`;
if (process.argv.includes("--check")) {
  const current = existsSync(OUT) ? readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") : "";
  if (current !== svg) { console.error(`make-demo: ${OUT.slice(ROOT.length + 1)} is stale; run node scripts/make-demo.mjs`); process.exit(1); }
  console.log("make-demo: docs/demo.svg is up to date");
  process.exit(0);
}
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, svg);
console.log(`make-demo: wrote ${OUT.slice(ROOT.length + 1)} (${W}x${H}, ${T}s loop, ${Buffer.byteLength(svg)} bytes)`);
