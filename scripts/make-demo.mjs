#!/usr/bin/env node
// Builds docs/demo.svg: the animated Claude Code session at the top of the README.
//   node scripts/make-demo.mjs            write docs/demo.svg
//   node scripts/make-demo.mjs --check    exit 1 if docs/demo.svg is stale (the tests run this)
// Source of truth: docs/demo-session.json, a real Claude Code session with the plugin (scripts/capture-demo.sh).
// The demo is honest: every word of input, Claude's text, tool calls and tool output comes verbatim from that
// transcript. Long text may be cut with an explicit "…" and steps may be left out, nothing is reworded. The only
// additions are Claude Code's own UI chrome (input box, ●, ⎿, tool headers, diff markers). The script fails if any
// rendered text fragment is not in the transcript. Same transcript + same script = same file, byte for byte.
// Pure SVG + CSS (GitHub renders README SVGs through <img>: CSS animation works, scripts and web fonts do not).
// With prefers-reduced-motion the animation is off and the final frame shows statically.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "docs/demo.svg");
const session = JSON.parse(readFileSync(join(ROOT, "docs/demo-session.json"), "utf8"));
const fail = (m) => { console.error(`make-demo: ${m}`); process.exit(1); };

// every string value in the transcript: rendered text must be a substring of one of these
const corpus = [];
(function walk(v) {
  if (typeof v === "string") corpus.push(v);
  else if (v && typeof v === "object") Object.values(v).forEach(walk);
})(session);
const inTranscript = (s) => s === "" || corpus.some((c) => c.includes(s));
const src = (s) => { if (!inTranscript(s)) fail(`not in docs/demo-session.json: ${JSON.stringify(s)}`); return s; };

// ---------- layout ----------
const W = 860, FS = 14, CW = 8.4, LH = 20; // CW = 0.6em; every text run gets textLength so any monospace font lines up
const PADX = 20, TOP = 40;
const COLS = Math.floor((W - 2 * PADX) / CW); // 97
const WRAP = COLS - 3; // text is word-wrapped here
const V = 24; // transcript rows visible; older rows scroll up out of view like a terminal
const AREA_Y = TOP + 14; // top of the transcript area
const BOX_Y = AREA_Y + V * LH + 12, BOX_H = 36;
const H = BOX_Y + BOX_H + 16;
const C = {
  bg: "#141413", bar: "#1f1e1d", border: "#3a3936", text: "#ececec", dim: "#9a9893", faint: "#6f6d68",
  accent: "#d97757", hot: "#eb8f6a", code: "#a8c7fa", ok: "#4eba65", add: "#8fd19e", del: "#f2a5a5",
  addBg: "rgba(78,186,101,.16)", delBg: "rgba(232,96,96,.17)",
};

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

// ---------- styled text ----------
// a styled string is an array of {ch, cls}; cls "" = text, "x" = chrome (UI glyphs, not checked against the transcript)
const sty = (text, cls = "") => [...text].map((ch) => ({ ch, cls }));
const plain = (chars) => chars.map((c) => c.ch).join("");
function mark(chars, phrases, cls) {
  const text = plain(chars);
  for (const p of phrases) {
    const i = text.indexOf(p);
    if (i < 0) { console.warn(`make-demo: "${p}" is not in the text any more, so it is not highlighted`); continue; }
    for (let k = i; k < i + p.length; k++) chars[k].cls = cls;
  }
  return chars;
}
// markdown inline code: Claude Code drops the backticks and colors the span
function md(text, base = "") {
  const out = [];
  text.split("`").forEach((part, i) => out.push(...sty(part, i % 2 ? "code" : base)));
  return out;
}
function wrap(chars, cols) {
  const text = plain(chars), lines = [];
  let start = 0;
  while (start < chars.length) {
    if (chars.length - start <= cols) { lines.push(chars.slice(start)); break; }
    let cut = text.lastIndexOf(" ", start + cols);
    if (cut <= start) cut = start + cols;
    lines.push(chars.slice(start, cut));
    start = text[cut] === " " ? cut + 1 : cut;
  }
  return lines;
}
// the first n sentences, with an explicit "…" when something is left out
const firstSentences = (text, n) => {
  const parts = text.split(/(?<=[.!?])\s+/);
  return parts.slice(0, n).join(" ") + (parts.length > n ? " …" : "");
};

// ---------- transcript model ----------
const rows = []; // {segs:[{col, chars}], bg?, show}
let t = 0;
const blank = () => rows.push({ segs: [], show: t });
// a block of text with a chrome lead ("● " or "⎿  ") on its first row and a hanging indent after it
function block(lead, leadCls, chars, { col = 0, indent = 2, cls } = {}) {
  const lines = wrap(chars, WRAP - col - indent);
  lines.forEach((l, i) => {
    const segs = [];
    if (i === 0 && lead) segs.push({ col, chars: sty(lead, leadCls) });
    segs.push({ col: col + indent, chars: l });
    rows.push({ segs, show: t, cls });
  });
}
const userRow = (prompt) => rows.push({ segs: [{ col: 0, chars: sty(">", "x u") }, { col: 2, chars: sty(src(prompt), "u") }], show: t });
function toolRow(name, arg) {
  rows.push({ segs: [{ col: 0, chars: sty("●", "x ok") }, { col: 2, chars: [...sty(name, "x b"), ...sty("(", "x"), ...sty(src(arg)), ...sty(")", "x")] }], show: t });
}
function results(lines) { // tool output under ⎿, dim
  lines.forEach((l, i) => {
    const segs = [];
    if (i === 0) segs.push({ col: 2, chars: sty("⎿", "x d") });
    segs.push({ col: 5, chars: l === "…" ? sty("…", "d") : sty(src(l), "d") });
    rows.push({ segs, show: t });
  });
}

// ---------- scene 1: xqc rage ----------
const run = session.run;
const steps = run.steps.filter((s) => !(s.type === "result" && s.is_error));
const errored = new Set(run.steps.filter((s) => s.type === "result" && s.is_error).map((s) => s.tool_use_id));
const tools = steps.filter((s) => s.type === "tool" && !errored.has(s.id));
const resultOf = (tool) => steps.find((s) => s.type === "result" && s.tool_use_id === tool.id).output;
const texts = steps.filter((s) => s.type === "text").map((s) => s.text);
const tool = (pred) => { const x = tools.find(pred); if (!x) fail("expected tool step is missing from the transcript"); return x; };

const typing = []; // {prompt, start, dur, enter}
function typePrompt(prompt, msPerChar, lead) {
  t += lead;
  const dur = (prompt.length * msPerChar) / 1000;
  typing.push({ prompt: src(prompt), start: t, dur, enter: t + dur + 0.45 });
  t += dur + 0.45;
}

typePrompt(run.prompt, 31, 0.7);
userRow(run.prompt);
blank();
t += 0.6;
{ // ● xQc'd prompt: + the fenced prompt, rendered without the fence like Claude Code does
  const m = /^(.*)\n```\w*\n([\s\S]*?)\n```$/.exec(texts[0]);
  if (!m) fail("first text step is not `xQc'd prompt:` + a fenced block");
  rows.push({ segs: [{ col: 0, chars: sty("●", "x") }, { col: 2, chars: sty(src(m[1]), "b") }], show: t });
  const body = mark(sty(src(m[2])), ["Swarm the fudge out of this. Up to 20 agents.", "Show proof."], "hot");
  for (const l of wrap(body, WRAP - 2)) { t += 0.05; rows.push({ segs: [{ col: 2, chars: l }], show: t }); }
}
blank();
t += 3.2; // read it
{
  const git = tool((x) => x.name === "Bash" && x.input.command.startsWith("git status --short && git log"));
  toolRow("Bash", git.input.command);
  t += 0.5;
  results(resultOf(git).split("\n"));
  blank();
}
t += 0.7;
{
  const said = texts.find((x) => x.includes("without subagents"));
  block("●", "x", mark(md(src(said)), ["I'm doing it myself without subagents."], "em"));
  blank();
}
t += 2.0;
{
  const read = tool((x) => x.name === "Read");
  toolRow("Read", read.input.file_path.replace(/^~\/demo-app\//, ""));
  blank();
}
t += 0.6;
{ // Edit: Claude Code shows it as Update(file) with a red/green diff
  const edit = tool((x) => x.name === "Edit");
  toolRow("Update", edit.input.file_path.replace(/^~\/demo-app\//, ""));
  t += 0.35;
  const a = edit.input.old_string.split("\n"), b = edit.input.new_string.split("\n");
  if (a.length !== b.length) fail("the Edit is not a line-for-line change; teach make-demo a real diff");
  const diff = [];
  a.forEach((l, i) => { if (l === b[i]) diff.push([" ", l]); else diff.push(["-", l], ["+", b[i]]); });
  diff.forEach(([sign, line], i) => {
    const lead = line.length - line.trimStart().length;
    const segs = [];
    if (i === 0) segs.push({ col: 2, chars: sty("⎿", "x d") });
    segs.push({ col: 5, chars: sty(sign, sign === "+" ? "x add" : sign === "-" ? "x del" : "x d") });
    segs.push({ col: 7 + lead, chars: sty(src(line.trimStart()), sign === "+" ? "add" : sign === "-" ? "del" : "d") });
    rows.push({ segs, show: t, bg: sign === "+" ? "add" : sign === "-" ? "del" : null });
  });
  blank();
}
t += 1.5;
{
  const test = tool((x) => x.name === "Bash" && x.input.command === "npm test");
  toolRow("Bash", test.input.command);
  t += 0.6;
  const out = resultOf(test).split("\n");
  const pick = (re) => { const l = out.find((x) => re.test(x)); if (!l) fail(`npm test output has no ${re}`); return l; };
  results([out[0], out[1], "…", pick(/^# pass \d+$/), pick(/^# fail \d+$/)]);
  blank();
}
t += 1.1;
{
  const full = texts[texts.length - 1];
  let shown = firstSentences(src(full.split("\n\n")[0]), 2);
  if (!shown.endsWith("…") && shown.length < full.length) shown += " …"; // the rest of the summary is left out
  block("●", "x", md(shown));
  blank();
}
t += 2.3;

// ---------- scene 2: xqc gen (the hook answers instantly, nothing goes to the model) ----------
const gen = session.gen;
typePrompt(gen.prompt, 30, 0.2);
userRow(gen.prompt);
t += 0.25;
{
  const [first, second, , ...rest] = gen.output.split("\n");
  const body = rest.join("\n");
  block("⎿", "x d", sty(src(first), "d"), { col: 2, indent: 3 });
  block("", "", sty(src(second), "d"), { col: 2, indent: 3 });
  blank();
  block("", "", mark(sty(src(body)), ["Now zerg it. Zerging is swarming times ten.", "up to 20 agents"], "hot"), { col: 2, indent: 3 });
}
const END = t;
const T = Math.round((END + 4.4) * 10) / 10; // loop length: hold the last screen, then fade and restart
const FADE = T - 0.5;

// ---------- honesty check: every non-chrome run must be verbatim transcript text ----------
for (const r of rows) for (const s of r.segs) {
  const runs = []; // split wherever the style changes (inline code lost its backticks, so it is checked on its own)
  s.chars.forEach((c, i) => {
    if (c.cls.startsWith("x")) return;
    if (i > 0 && s.chars[i - 1].cls === c.cls && runs.length) runs[runs.length - 1] += c.ch; else runs.push(c.ch);
  });
  for (const piece of runs.flatMap((x) => x.split("…"))) if (!inTranscript(piece.replace(/ $/, ""))) fail(`rendered text is not in the transcript: ${JSON.stringify(piece)}`);
}

// ---------- CSS animation helpers ----------
const pct = (s) => `${+Math.min(100, Math.max(0, (s / T) * 100)).toFixed(3)}%`;
const keyframes = [];
const kf = (body) => { keyframes.push(body); return `a${keyframes.length - 1}`; };
const anim = (name) => `animation:${name} ${T}s linear infinite`;
const appear = (at) => kf(`0%,${pct(Math.max(0, at - 0.001))}{opacity:0}${pct(at)},100%{opacity:1}`);
const during = (a, b) => kf(`0%,${pct(a - 0.001)}{opacity:0}${pct(a)},${pct(b)}{opacity:1}${pct(b + 0.001)},100%{opacity:0}`);
// a property that jumps between held values: [[time, value], ...] starting at time 0
function held(prop, points, timing = "") {
  let body = "";
  points.forEach(([at, v], i) => {
    const next = points[i + 1];
    const from = pct(at), to = next ? pct(next[0] - 0.001) : "100%";
    body += `${from === to ? from : `${from},${to}`}{${prop}:${v}${timing}}`;
  });
  return kf(body);
}

// ---------- render ----------
const rowY = (i) => AREA_Y + i * LH; // top of row i in the (unscrolled) transcript
const colX = (c) => PADX + c * CW;
function textEl(x, baseline, chars) {
  const runs = [];
  for (const c of chars) {
    const cls = c.cls.replace(/^x ?/, "");
    if (runs.length && runs[runs.length - 1].cls === cls) runs[runs.length - 1].s += c.ch;
    else runs.push({ cls, s: c.ch });
  }
  const body = runs.map((u) => (u.cls ? `<tspan class="${u.cls}">${esc(u.s)}</tspan>` : esc(u.s))).join("");
  // UI glyphs (● ⎿ >) sit alone and keep their own width; text runs are stretched to exact cells
  const glyph = chars.length === 1 && /[●⎿>+\-]/.test(chars[0].ch) && chars[0].cls.startsWith("x");
  const fit = glyph ? "" : ` textLength="${(chars.length * CW).toFixed(1)}" lengthAdjust="spacing"`;
  return `<text x="${x.toFixed(1)}" y="${baseline}"${fit}>${body}</text>`;
}

const out = [];
rows.forEach((r, i) => {
  if (!r.segs.length) return;
  const y = rowY(i);
  let inner = "";
  if (r.bg) inner += `<rect class="${r.bg}bg" x="${colX(4) - 2}" y="${y + 1}" width="${(WRAP - 4) * CW}" height="${LH}"/>`;
  for (const s of r.segs) inner += textEl(colX(s.col), y + FS + 1, s.chars);
  out.push(r.show > 0 ? `<g style="${anim(appear(r.show))}">${inner}</g>` : `<g>${inner}</g>`);
});

// scrolling: when a new row lands below the visible area, the transcript jumps up (like a terminal)
const scroll = [[0, 0]];
rows.forEach((r, i) => {
  if (!r.segs.length) return;
  const need = Math.max(0, i + 1 - V);
  const last = scroll[scroll.length - 1];
  if (need > last[1]) { if (last[0] === r.show) last[1] = need; else scroll.push([r.show, need]); }
});
const finalScroll = scroll[scroll.length - 1][1];
const scrollName = held("transform", scroll.map(([at, n]) => [at, `translateY(${-n * LH}px)`]));

// input box: the prompt is typed in, then moves into the transcript on Enter
const boxText = [];
const boxBase = BOX_Y + BOX_H / 2 + 5;
const boxX = colX(3);
const cursorPts = [[0, "translateX(0)"]];
for (const p of typing) {
  const n = p.prompt.length;
  boxText.push(`<g class="typed" style="${anim(during(p.start, p.enter))}">${textEl(boxX, boxBase, sty(p.prompt))}</g>`);
  boxText.push(`<rect class="cover" x="${boxX}" y="${BOX_Y + 6}" width="${(n * CW + 2).toFixed(1)}" height="${BOX_H - 12}" style="${anim(kf(
    `0%,${pct(p.start - 0.001)}{opacity:0;transform:translateX(0)}` +
    `${pct(p.start)}{opacity:1;transform:translateX(0);animation-timing-function:steps(${n},end)}` +
    `${pct(p.start + p.dur)}{opacity:1;transform:translateX(${(n * CW).toFixed(1)}px)}` +
    `${pct(p.start + p.dur + 0.001)},100%{opacity:0;transform:translateX(${(n * CW).toFixed(1)}px)}`))}"/>`);
}
{ // cursor: steps along while typing, back to the start after Enter
  let body = "0%{transform:translateX(0)}";
  for (const p of typing) {
    const end = `translateX(${(p.prompt.length * CW).toFixed(1)}px)`;
    body += `${pct(p.start)}{transform:translateX(0);animation-timing-function:steps(${p.prompt.length},end)}`;
    body += `${pct(p.start + p.dur)},${pct(p.enter)}{transform:${end}}${pct(p.enter + 0.001)}{transform:translateX(0)}`;
  }
  body += "100%{transform:translateX(0)}";
  boxText.push(`<rect class="cur" x="${boxX}" y="${BOX_Y + BOX_H / 2 - 9}" width="${CW}" height="${FS + 3}" style="${anim(kf(body))}"/>`);
}

const fade = kf(`0%,${pct(FADE)}{opacity:1}100%{opacity:0}`);
const css = [
  `text{font-family:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,"Liberation Mono","DejaVu Sans Mono",monospace;font-size:${FS}px;fill:${C.text};white-space:pre}`,
  `.u{fill:${C.dim}}.d{fill:${C.dim}}.b{font-weight:600}.ok{fill:${C.ok}}.code{fill:${C.code}}`,
  `.hot{fill:${C.hot}}.em{fill:#fff;font-weight:600}.add{fill:${C.add}}.del{fill:${C.del}}`,
  `.addbg{fill:${C.addBg}}.delbg{fill:${C.delBg}}.cover{fill:${C.bg}}.cur{fill:${C.text}}`,
  ...keyframes.map((k, i) => `@keyframes a${i}{${k}}`),
  `#scroll{transform:translateY(${-finalScroll * LH}px);${anim(scrollName)}}`,
  `.fade{${anim(fade)}}`,
  `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`,
  // base styles are the final frame: covers hidden, every row visible, scrolled to the end, box empty
  `.cover,.typed{opacity:0}`,
];

const title = "xqc-mode in Claude Code: xqc rage fixes a login bug, then xqc gen writes a zerg prompt";
const desc = `A real Claude Code session with the xqc-mode plugin, condensed (full transcript in docs/demo-session.json). ` +
  `The user types "${run.prompt}" and Claude shows the xQc'd prompt, then does the work itself without subagents, ` +
  `fixes src/auth.js and runs npm test (# pass 4, # fail 0). Then "${gen.prompt}" is answered instantly by the hook ` +
  `with a generated prompt, and nothing is sent to the model.`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title>
<desc id="d">${esc(desc)}</desc>
<style>
${css.join("\n")}
</style>
<defs><clipPath id="boxin"><rect x="${PADX - 5}" y="${BOX_Y + 2}" width="${W - 2 * PADX + 10}" height="${BOX_H - 4}"/></clipPath><clipPath id="area"><rect x="0" y="${AREA_Y + 1}" width="${W}" height="${V * LH + 2}"/></clipPath></defs>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${C.bg}" stroke="${C.border}"/>
<path d="M0.5 ${TOP}V10.5a10 10 0 0 1 10-10h${W - 21}a10 10 0 0 1 10 10V${TOP}z" fill="${C.bar}"/>
<line x1="0.5" y1="${TOP}" x2="${W - 0.5}" y2="${TOP}" stroke="${C.border}"/>
<circle cx="22" cy="20" r="6" fill="#ff5f57"/><circle cx="42" cy="20" r="6" fill="#febc2e"/><circle cx="62" cy="20" r="6" fill="#28c840"/>
<text x="${W / 2}" y="25" text-anchor="middle" style="fill:${C.faint};font-size:13px">${esc(`${run.cwd} — claude`)}</text>
<g class="fade">
<g clip-path="url(#area)"><g id="scroll">
${out.join("\n")}
</g></g>
<rect x="${PADX - 6}" y="${BOX_Y}" width="${W - 2 * PADX + 12}" height="${BOX_H}" rx="7" fill="none" stroke="${C.accent}" stroke-width="1.2"/>
${textEl(colX(1), boxBase, sty(">", "x"))}
<g clip-path="url(#boxin)">
${boxText.join("\n")}
</g>
</g>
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
console.log(`make-demo: wrote ${OUT.slice(ROOT.length + 1)} (${W}x${H}, ${T}s loop, ${rows.length} rows, ${Buffer.byteLength(svg)} bytes)`);
