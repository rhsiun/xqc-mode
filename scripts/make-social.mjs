#!/usr/bin/env node
// Builds .github/social-preview.png (1280x640), the image GitHub/Twitter/Slack show for a link to the repo.
//   node scripts/make-social.mjs
// No dependencies: writes an HTML page to a temp folder and screenshots it with a headless Chromium.
// Chromium is found in Playwright's cache (`npx playwright install chromium-headless-shell` or `... chromium`),
// or set CHROME_PATH to any Chrome/Chromium binary. Upload the PNG in the repo's Settings > Social preview.
// The card is real: the prompt and xQc'd prompt from the Claude Code session in docs/demo-session.json.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, platform, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, ".github/social-preview.png");
const W = 1280, H = 640;
const fail = (m) => { console.error(`make-social: ${m}`); process.exit(1); };

// ---------- find a Chromium ----------
function findChromium() {
  if (process.env.CHROME_PATH) {
    if (!existsSync(process.env.CHROME_PATH)) fail(`CHROME_PATH does not exist: ${process.env.CHROME_PATH}`);
    return process.env.CHROME_PATH;
  }
  const caches = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    join(homedir(), ".cache/ms-playwright"),
    join(homedir(), "Library/Caches/ms-playwright"),
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "ms-playwright"),
  ].filter((d) => d && existsSync(d));
  // inside each browser folder, the binary for this OS (headless shell first: it is the lightest)
  const inner = {
    linux: ["chrome-headless-shell-linux64/chrome-headless-shell", "chrome-linux64/chrome", "chrome-linux/chrome"],
    darwin: [
      "chrome-headless-shell-mac-arm64/chrome-headless-shell", "chrome-headless-shell-mac-x64/chrome-headless-shell",
      "chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium", "chrome-mac/Chromium.app/Contents/MacOS/Chromium",
    ],
    win32: ["chrome-headless-shell-win64/chrome-headless-shell.exe", "chrome-win64/chrome.exe", "chrome-win/chrome.exe"],
  }[platform()] || [];
  const version = (d) => Number((/-(\d+)$/.exec(d) || [0, 0])[1]);
  for (const cache of caches) {
    const dirs = readdirSync(cache).filter((d) => /^chromium(_headless_shell)?-\d+$/.test(d))
      .sort((a, b) => version(b) - version(a) || (a.includes("headless") ? -1 : 1));
    for (const d of dirs) for (const rel of inner) if (existsSync(join(cache, d, rel))) return join(cache, d, rel);
  }
  const system = {
    linux: ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"],
    darwin: ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium"],
    win32: [join(process.env.PROGRAMFILES || "C:\\Program Files", "Google/Chrome/Application/chrome.exe")],
  }[platform()] || [];
  const found = system.find((p) => existsSync(p));
  if (found) return found;
  fail("no Chromium found. Install one with `npx playwright install chromium-headless-shell`, or set CHROME_PATH to a Chrome/Chromium binary.");
}

// ---------- content (verbatim from the real Claude Code session in docs/demo-session.json) ----------
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const run = JSON.parse(readFileSync(join(ROOT, "docs/demo-session.json"), "utf8")).run;
const PROMPT = run.prompt; // "xqc rage: fix the login bug in src/auth.js. don't touch the tests."
const m = /^(.*)\n```\w*\n([\s\S]*?)\n```$/.exec(run.steps.find((s) => s.type === "text").text);
if (!m) fail("docs/demo-session.json: the first text step is not `xQc'd prompt:` + a fenced block");
const [, HEAD, XQ] = m;
const HOT = ["Swarm the fudge out of this.", "Up to 20 agents."];

// excerpt: the opening sentences, "…", the swarm line, "…" (whole sentences only, every cut marked)
function excerpt(text, maxChars) {
  const sents = text.split(/(?<=[.!?])\s+/);
  const hot = sents.findIndex((x) => x === HOT[0]);
  if (hot < 0) fail(`"${HOT[0]}" is not in the xQc'd prompt any more; pick a new highlight`);
  const tail = sents.slice(hot, hot + 2).join(" ") + " …";
  let head = "";
  for (const x of sents.slice(0, hot)) {
    if ((head + " " + x + " … " + tail).length > maxChars) break;
    head = head ? head + " " + x : x;
  }
  return head + " … " + tail;
}
let sampleHtml = esc(excerpt(XQ, 150));
for (const h of HOT) sampleHtml = sampleHtml.split(esc(h)).join(`<b>${esc(h)}</b>`);

const SANS = `"Inter","SF Pro Display","Segoe UI","Helvetica Neue","Lato","Ubuntu",Arial,sans-serif`;
const MONO = `"JetBrains Mono","SF Mono",Menlo,Consolas,"DejaVu Sans Mono","Liberation Mono",monospace`;
const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden}
body{background:#100f0e;color:#e6edf3;font-family:${SANS};position:relative}
.glow{position:absolute;inset:0;background:
  radial-gradient(620px 420px at 1120px 40px,rgba(217,119,87,.20),transparent 70%),
  radial-gradient(560px 380px at 80px 640px,rgba(63,185,80,.13),transparent 70%)}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 1.2px,transparent 1.3px);background-size:28px 28px;
  -webkit-mask-image:linear-gradient(115deg,transparent 35%,#000 100%)}
.wrap{position:absolute;left:96px;right:96px;top:70px;bottom:64px;display:flex;flex-direction:column}
h1{font-size:132px;line-height:1;font-weight:900;letter-spacing:-4px}
h1 span{color:#e8875f}
.tag{font-family:${MONO};font-size:31px;margin-top:22px;color:#c9d1d9;font-weight:600}
.tag em{font-style:normal;color:#e8875f}
.term{margin-top:34px;background:#1a1918;border:1.5px solid #3a3936;border-radius:14px;padding:20px 24px 22px;
  font-family:${MONO};font-size:20px;line-height:1.55;box-shadow:0 18px 50px rgba(0,0,0,.45)}
.box{border:1.5px solid #d97757;border-radius:9px;padding:7px 16px;color:#ececec;font-weight:600}
.box i{font-style:normal;color:#d97757;margin-right:12px}
.said{margin-top:14px;display:flex;gap:14px;color:#ececec}
.said .dot{color:#ececec}
.said h3{font:inherit;font-weight:700}
.out{color:#cfcdc8;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}.out b{color:#eb8f6a;font-weight:600}
.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:baseline}
.where{font-size:27px;font-weight:700;color:#e6edf3;letter-spacing:.2px}
.where span{color:#6e7681;margin:0 10px}
.fan{font-size:20px;color:#8b949e;border:1.5px solid #30363d;border-radius:999px;padding:6px 16px}
</style></head><body>
<div class="glow"></div><div class="dots"></div>
<div class="wrap">
  <h1>xqc<span>-mode</span></h1>
  <div class="tag">prompt like xQc. <em>swarm it.</em> <em>zerg it.</em> make no mistakes.</div>
  <div class="term">
    <div class="box"><i>&gt;</i>${esc(PROMPT)}</div>
    <div class="said"><span class="dot">●</span><div><h3>${esc(HEAD)}</h3><div class="out">${sampleHtml}</div></div></div>
  </div>
  <div class="foot">
    <div class="where">Claude Code<span>·</span>Codex<span>·</span>Kiro<span>·</span>MCP</div>
    <div class="fan">unofficial fan project</div>
  </div>
</div>
</body></html>
`;

// ---------- render ----------
const chrome = findChromium();
const scratch = mkdtempSync(join(tmpdir(), "xqc-social-"));
try {
  const page = join(scratch, "social.html");
  const shot = join(scratch, "social.png");
  writeFileSync(page, html);
  const r = spawnSync(chrome, [
    "--headless", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
    `--user-data-dir=${join(scratch, "profile")}`, `--window-size=${W},${H}`, `--screenshot=${shot}`, pathToFileURL(page).href,
  ], { encoding: "utf8", timeout: 60000 });
  if (!existsSync(shot)) fail(`Chromium did not write a screenshot (${chrome}):\n${(r.stderr || r.error || "").toString().slice(-2000)}`);
  const png = readFileSync(shot);
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20); // IHDR
  if (w !== W || h !== H) fail(`expected ${W}x${H}, Chromium produced ${w}x${h}`);
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, png);
  console.log(`make-social: wrote ${OUT.slice(ROOT.length + 1)} (${W}x${H}, ${png.length} bytes) with ${chrome}`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
