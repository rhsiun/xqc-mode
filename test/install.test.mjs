// End-to-end tests for the skills-only installers: install.sh (Linux, macOS) and install.ps1 (Windows, under Windows
// PowerShell 5.1 and, when present, PowerShell 7). Every run uses --project / -Project in a fresh temp dir, so the real
// home folder is never touched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join, dirname, delimiter } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, realpathSync, readFileSync, writeFileSync, existsSync, lstatSync, readdirSync, rmSync } from "node:fs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SKILL = join(ROOT, "skills", "xqc-mode");
const WIN = process.platform === "win32";

// The real environment (Windows needs SystemRoot etc.) minus anything that changes the hook's behaviour, with this
// node first on PATH so the installer finds it and writes the Kiro hook.
const BASE_ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDECODE|USER_PROMPT|XQC_.*)$/i.test(k)));
const pathKey = Object.keys(BASE_ENV).find((k) => k.toUpperCase() === "PATH") || "PATH";
BASE_ENV[pathKey] = dirname(process.execPath) + delimiter + (BASE_ENV[pathKey] || "");

const has = (cmd, args) => { const r = spawnSync(cmd, args, { stdio: "ignore", timeout: 20000 }); return !r.error && r.status === 0; };

const installers = [
  { name: "install.sh", skip: WIN ? "POSIX installer (Windows uses install.ps1)" : false,
    run: (args) => ["sh", [join(ROOT, "install.sh"), ...args]],
    flag: { project: "--project", force: "--force", noHooks: "--no-hooks", link: "--link", help: "--help" } },
];
for (const exe of ["powershell.exe", "pwsh"]) {
  const skip = !WIN ? "Windows installer (POSIX uses install.sh)"
    : exe === "pwsh" && !has("pwsh", ["-NoProfile", "-Command", "exit 0"]) ? "PowerShell 7 (pwsh) not installed" : false;
  installers.push({ name: `install.ps1 (${exe})`, skip,
    run: (args) => [exe, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", join(ROOT, "install.ps1"), ...args]],
    flag: { project: "-Project", force: "-Force", noHooks: "-NoHooks", link: "-Link", help: "-Help" } });
}

// realpath.native: long names and resolved links on Windows (tmpdir() can be an 8.3 path like C:\Users\RUNNER~1)
const real = (p) => realpathSync.native(p);
const fresh = () => real(mkdtempSync(join(tmpdir(), "xqc-install-")));
const same = (a, b) => assert.equal(real(a), real(b));
const norm = (p) => p.replace(/\\/g, "/");
const filesIn = (dir, pre = "") => readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? filesIn(join(dir, e.name), pre + e.name + "/") : [pre + e.name]).sort();

// async, so the cases of one installer run side by side (PowerShell takes about a second to start)
function install(inst, cwd, args) {
  const [cmd, argv] = inst.run(args);
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, argv, { cwd, env: BASE_ENV, stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    p.stdout.setEncoding("utf8").on("data", (d) => (out += d));
    p.stderr.setEncoding("utf8").on("data", (d) => (err += d));
    const timer = setTimeout(() => p.kill(), 60000);
    p.on("error", reject);
    p.on("close", (status) => { clearTimeout(timer); resolve({ status, out: out.replace(/\r\n/g, "\n"), err }); });
  });
}
async function installOk(inst, cwd, args) {
  const r = await install(inst, cwd, [inst.flag.project, ...args]);
  assert.equal(r.status, 0, r.err + r.out);
  return r.out;
}

// "ok    <path>" / "skip  <path> (...)" lines, as paths from the install base (.kiro/..., .claude/..., .agents/...)
const report = (out, word) => out.split("\n").filter((l) => l.startsWith(word.padEnd(6)))
  .map((l) => { const p = norm(l.slice(6).replace(/ \(.*\)$/, "")); return p.match(/\/(\.(?:kiro|claude|agents)\/.*)$/)?.[1] ?? p; });

// Every printed config snippet: the indented lines after an "Optional ..." line. Fragments ("key": {...}) get wrapped.
function snippets(out) {
  const lines = out.split("\n"), found = [];
  lines.forEach((l, i) => { if (l.startsWith("Optional") && lines[i + 1]?.startsWith("  ")) found.push(lines[i + 1].trim()); });
  return found.map((s) => JSON.parse(s.startsWith("{") ? s : `{${s}}`));
}
const commandPath = (cmd, tail = "") => {
  const m = cmd.match(new RegExp(`^node "(.+)"${tail}$`));
  assert.ok(m, `unexpected hook command: ${cmd}`);
  return m[1];
};

function runKiroHook(script) {
  const r = spawnSync(process.execPath, [script, "--format", "kiro"], { env: { ...BASE_ENV, USER_PROMPT: "xqc zerg: fix a.js" }, encoding: "utf8", timeout: 10000 });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}

const KIRO = [".kiro/skills/xqc-mode", ".kiro/agents/xqc-rewriter.md", ".kiro/hooks/xqc-mode.json"];
const CLAUDE = [".claude/skills/xqc-mode", ".claude/agents/xqc-rewriter.md"];
const AGENTS = [".agents/skills/xqc-mode"];

for (const inst of installers) test(inst.name, { skip: inst.skip, concurrency: true }, async (suite) => {
  const cases = [];
  const t = (name, fn) => cases.push(suite.test(name, async () => {
    const dir = fresh();
    try { await fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
  }));

  t("default install puts every file in place, writes a working Kiro hook and prints valid JSON snippets", async (dir) => {
    const out = await installOk(inst, dir, []);
    assert.deepEqual(report(out, "ok"), [...KIRO, ...CLAUDE, ...AGENTS]);
    assert.deepEqual(report(out, "skip"), []);
    for (const s of ["kiro", "claude", "agents"]) assert.deepEqual(filesIn(join(dir, `.${s}`, "skills", "xqc-mode")), filesIn(SKILL), s);
    assert.equal(readFileSync(join(dir, ".kiro/agents/xqc-rewriter.md"), "utf8"), readFileSync(join(ROOT, "kiro/agents/xqc-rewriter.md"), "utf8"));
    assert.equal(readFileSync(join(dir, ".claude/agents/xqc-rewriter.md"), "utf8"), readFileSync(join(ROOT, "agents/xqc-rewriter.md"), "utf8"));

    const raw = readFileSync(join(dir, ".kiro/hooks/xqc-mode.json"));
    assert.notDeepEqual([...raw.subarray(0, 3)], [0xef, 0xbb, 0xbf], "hook file must not start with a BOM");
    const hook = JSON.parse(raw.toString("utf8"));
    const script = commandPath(hook.hooks[0].action.command, " --format kiro");
    same(script, join(dir, ".kiro/skills/xqc-mode/scripts/hook.mjs"));
    assert.deepEqual({ ...hook, hooks: [{ ...hook.hooks[0], action: { ...hook.hooks[0].action, command: "*" } }] }, {
      version: "v1",
      hooks: [{ name: "xqc-mode", description: "xqc: <prompt> runs an xQc-style rewrite of the prompt in this chat; xqc gen: <prompt> only generates it",
        trigger: "UserPromptSubmit", action: { type: "command", command: "*" }, timeout: 10, enabled: true }],
    });
    assert.match(runKiroHook(script), /<xqc_prompt level="zerg">/);

    const [mcp, claude, codex, ...rest] = snippets(out);
    assert.deepEqual(rest, []);
    assert.equal(mcp.xqc.command, "node");
    same(mcp.xqc.args[0], join(ROOT, "mcp/server.mjs"));
    same(commandPath(claude.hooks.UserPromptSubmit[0].hooks[0].command), join(dir, ".claude/skills/xqc-mode/scripts/hook.mjs"));
    same(commandPath(codex.hooks.UserPromptSubmit[0].hooks[0].command), join(dir, ".agents/skills/xqc-mode/scripts/hook.mjs"));
    assert.equal(codex.hooks.UserPromptSubmit[0].hooks[0].timeout, 10);
  });

  t("a second run skips what exists; force replaces it", async (dir) => {
    await installOk(inst, dir, ["kiro"]);
    const skill = join(dir, ".kiro/skills/xqc-mode/SKILL.md"), hookFile = join(dir, ".kiro/hooks/xqc-mode.json");
    writeFileSync(skill, "local edit"); writeFileSync(hookFile, "{}");
    const again = await installOk(inst, dir, ["kiro"]);
    assert.deepEqual(report(again, "skip"), KIRO);
    assert.deepEqual(report(again, "ok"), []);
    assert.equal(readFileSync(skill, "utf8"), "local edit");
    assert.equal(snippets(again).length, 1, "kiro only: just the MCP snippet");

    const forced = await installOk(inst, dir, ["kiro", inst.flag.force]);
    assert.deepEqual(report(forced, "ok"), KIRO);
    assert.equal(readFileSync(skill, "utf8"), readFileSync(join(SKILL, "SKILL.md"), "utf8"));
    assert.equal(JSON.parse(readFileSync(hookFile, "utf8")).hooks[0].name, "xqc-mode");
  });

  t("no-hooks installs the skill without the Kiro hook", async (dir) => {
    const out = await installOk(inst, dir, ["kiro", inst.flag.noHooks]);
    assert.deepEqual(report(out, "ok"), KIRO.slice(0, 2));
    assert.ok(existsSync(join(dir, ".kiro/skills/xqc-mode/SKILL.md")));
    assert.ok(!existsSync(join(dir, ".kiro/hooks")));
  });

  t("link links to the repo, and force swaps the links for copies without touching the repo", async (dir) => {
    const out = await installOk(inst, dir, ["all", inst.flag.link]);
    assert.deepEqual(report(out, "ok"), [...KIRO, ...CLAUDE, ...AGENTS]);
    for (const p of [...KIRO.slice(0, 2), ...CLAUDE, ...AGENTS].filter((p) => !p.endsWith(".md")))
      assert.ok(lstatSync(join(dir, p)).isSymbolicLink(), `${p} should be a link (junction on Windows)`); // Node reports junctions as links
    for (const p of [KIRO[1], CLAUDE[1]]) {
      // POSIX always links files; Windows needs Developer Mode or admin for a file symlink, else install.ps1 copies with a note
      if (!lstatSync(join(dir, p)).isSymbolicLink()) {
        assert.ok(WIN, `${p} should be a symlink`);
        assert.match(out, new RegExp(`${p.split("/").pop().replace(".", "\\.")} \\(copied: `));
      }
    }
    same(join(dir, ".claude/skills/xqc-mode"), SKILL);
    same(join(dir, ".kiro/agents/xqc-rewriter.md"), join(ROOT, "kiro/agents/xqc-rewriter.md"));
    assert.match(runKiroHook(join(dir, ".kiro/skills/xqc-mode/scripts/hook.mjs")), /<xqc_prompt level="zerg">/);

    const before = filesIn(SKILL);
    const forced = await installOk(inst, dir, ["all", inst.flag.force]);
    assert.deepEqual(report(forced, "ok"), [...KIRO, ...CLAUDE, ...AGENTS]);
    assert.ok(!lstatSync(join(dir, ".claude/skills/xqc-mode")).isSymbolicLink());
    assert.deepEqual(filesIn(SKILL), before, "replacing a link must not delete the repo's files");
    assert.deepEqual(filesIn(join(dir, ".claude/skills/xqc-mode")), before);
  });

  t("help prints the usage; an unknown argument exits 2", async (dir) => {
    const help = await install(inst, dir, [inst.flag.help]);
    assert.equal(help.status, 0, help.err);
    assert.match(help.out, /Usage: .*install\.(sh|ps1)/);
    assert.deepEqual(readdirSync(dir), []);
    const bad = await install(inst, dir, ["--bogus"]);
    assert.equal(bad.status, 2);
    assert.match(bad.err, /unknown argument: --bogus/);
    assert.deepEqual(readdirSync(dir), []);
  });
  await Promise.all(cases);
});
