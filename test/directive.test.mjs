import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseDirective, buildTurn, promptMessage, defaultsFrom } from "../skills/xqc-mode/scripts/directive.mjs";
import { extractFacts } from "../skills/xqc-mode/scripts/xqc.mjs";

const HOOK = fileURLToPath(new URL("../skills/xqc-mode/scripts/hook.mjs", import.meta.url));
const D = defaultsFrom({});
const parse = (t, o = {}) => parseDirective(t, { defaults: D, ...o });

// The real environment (Windows needs SystemRoot etc.) minus anything that changes the hook's behaviour.
const BASE_ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDECODE|USER_PROMPT|XQC_.*)$/.test(k)));
// run the hook; `stdin` is the raw stdin text (default: Claude/Codex-style JSON with the prompt)
function runHook(prompt, { env = {}, args = [], stdin, extra = {} } = {}) {
  const input = stdin !== undefined ? stdin : JSON.stringify({ hook_event_name: "UserPromptSubmit", prompt, ...extra });
  const r = spawnSync(process.execPath, [HOOK, ...args], { input, env: { ...BASE_ENV, ...env }, encoding: "utf8", timeout: 5000 });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}
const CLAUDE = { CLAUDECODE: "1" };
const hook = (prompt, env = CLAUDE, o = {}) => { const out = runHook(prompt, { env, ...o }); return out ? JSON.parse(out) : null; };

test("prefix parsing: options in any order, defaults, agent cap", () => {
  assert.deepEqual(parse("xqc: fix a.js"), { ...D, gen: false, both: false, yap: false, jargon: false, censor: "pg", agents: undefined, prompt: "fix a.js" });
  const yj = parse("xqc zerg yap jargon: add LODs"); assert.equal(yj.yap, true); assert.equal(yj.jargon, true); assert.equal(yj.level, "zerg");
  assert.equal(parse("xqc rage ramble nerd: x").yap, true); assert.equal(parse("xqc rage ramble nerd: x").jargon, true);
  const d = parse("XQC zerg think 12 both bleep: build it\nsecond line");
  assert.equal(d.level, "zerg"); assert.equal(d.show, "thinking"); assert.equal(d.agents, 12);
  assert.equal(d.both, true); assert.equal(d.censor, "bleep"); assert.equal(d.prompt, "build it\nsecond line");
  assert.equal(parse("xqc gen rage hand: x y").gen, true);
  assert.equal(parse("xqc gen rage hand: x y").engine, "hand");
  assert.equal(parse("xqc mode quiet: x").show, "quiet");
});

test("prefix parsing leaves ordinary messages alone", () => {
  for (const t of ["xqc this: fix it", "xqc for: blah", "fix a.js", "what is xqc: tell me", "xqcfoo: x", "xqc is great, see: this", "  hello xqc: x"])
    assert.equal(parse(t), null, t);
  assert.match(parse("xqc:   ").error, /nothing to xqc/);
  assert.match(parse("xqc 500: x").error, /1 to 128/);
});

test("request parsing (MCP prompts, slash commands): colon options or leading levels", () => {
  assert.equal(parse("zerg think: build a game", { requirePrefix: false }).show, "thinking");
  const lead = parse("rage zerg fix the login bug", { requirePrefix: false });
  assert.equal(lead.level, "zerg"); assert.equal(lead.prompt, "fix the login bug");
  const note = parse("Note: the build is slow. Fix it.", { requirePrefix: false });
  assert.equal(note.prompt, "Note: the build is slow. Fix it.");
  assert.equal(parse("Show the user list on /admin", { requirePrefix: false }).prompt, "Show the user list on /admin");
});

test("env defaults, bad values ignored", () => {
  assert.deepEqual(defaultsFrom({ XQC_LEVEL: "ZERG", XQC_SHOW: "think", XQC_ENGINE: "hand" }), { level: "zerg", show: "output", engine: "hand" });
  assert.deepEqual(defaultsFrom({ XQC_SHOW: "thinking", XQC_LEVEL: "nope" }), { level: "cook", show: "thinking", engine: "fast" });
});

test("run context carries the xQc prompt, every fact, the translator and the visibility rule", () => {
  const p = "Add a dark mode toggle in src/Settings.tsx. Don't change the color tokens. Cache it for 5 minutes.";
  for (const [show, re] of [["output", /Start your reply with the line `xQc'd prompt:`/], ["thinking", /Do not print the xQc prompt in your reply/], ["quiet", /Do not print or restate/]]) {
    const t = buildTurn(parse(`xqc zerg ${show === "output" ? "show" : show === "thinking" ? "think" : "quiet"} 7: ${p}`));
    assert.equal(t.kind, "context");
    assert.match(t.text, re);
    assert.match(t.text, /<xqc_prompt level="zerg">[\s\S]*up to 7 agents[\s\S]*<\/xqc_prompt>/i);
    assert.match(t.text, /<translator>[\s\S]*max 7[\s\S]*<\/translator>/);
    assert.match(t.text, /Never skip approvals or permissions/);
    for (const f of extractFacts(p)) assert.ok(t.text.includes(f), f);
  }
});

test("fast gen is a display; hand modes ask the model to write it", () => {
  const g = buildTurn(parse("xqc gen both: fix a.js"));
  assert.equal(g.kind, "display");
  assert.match(g.text, /fix a\.js[\s\S]*--- translator/);
  const h = buildTurn(parse("xqc hand think: fix a.js"), { skillPath: "/x/SKILL.md" });
  assert.match(h.text, /<request>\nfix a\.js\n<\/request>/);
  assert.match(h.text, /\/x\/SKILL\.md/);
  assert.match(h.text, /in your thinking, not in your reply/);
  assert.match(buildTurn(parse("xqc hand gen: fix a.js")).text, /Do not do the task/);
});

test("MCP prompt message: gen echoes in a fence that survives backticks in the prompt", () => {
  const d = parse("fix it:\n```js\nx()\n```", { requirePrefix: false });
  d.gen = true;
  const m = promptMessage(d);
  assert.match(m, /^Reply with exactly/);
  assert.match(m, /````text\n[\s\S]*```js\nx\(\)\n```[\s\S]*\n````$/);
  const run = promptMessage(parse("zerg: fix a.js", { requirePrefix: false }));
  assert.match(run, /^fix a\.js\n\n---\nxqc-mode:/);
});

test("hook (Claude Code): passes through, injects, blocks gen and errors, survives junk", () => {
  for (const p of ["fix the bug", "xqc this: fix the bug", "/xqc-mode:unxqc swarm it"]) assert.equal(hook(p), null, p);
  assert.equal(runHook("", { env: CLAUDE, stdin: "not json" }), "");
  assert.equal(runHook("", { env: CLAUDE, stdin: JSON.stringify({ prompt: 5 }) }), "");
  const run = hook("xqc zerg: fix a.js");
  assert.equal(run.hookSpecificOutput.hookEventName, "UserPromptSubmit");
  assert.match(run.hookSpecificOutput.additionalContext, /<xqc_prompt level="zerg">[\s\S]*fix a\.js/);
  const gen = hook("xqc gen: fix a.js");
  assert.equal(gen.decision, "block");
  assert.match(gen.reason, /Nothing was sent to the model[\s\S]*fix a\.js/);
  assert.equal(gen.hookSpecificOutput.suppressOriginalPrompt, true);
  assert.equal(hook("xqc: ").decision, "block");
  assert.match(hook("/xqc-mode:xqc rage fix a.js").hookSpecificOutput.additionalContext, /level="rage"/);
  assert.equal(hook("/xqc-gen zerg: fix a.js").decision, "block");
  assert.match(hook("xqc: fix a.js", { ...CLAUDE, XQC_LEVEL: "rage", XQC_ENGINE: "hand" }).hookSpecificOutput.additionalContext, /level `rage`[\s\S]*SKILL\.md/);
});

// Codex parses hook output with deny_unknown_fields: only these keys are allowed.
const CODEX_TOP = new Set(["continue", "stopReason", "systemMessage", "suppressOutput", "decision", "reason", "hookSpecificOutput"]);
const CODEX_HSO = new Set(["hookEventName", "additionalContext"]);
const codexValid = (o) => Object.keys(o).every((k) => CODEX_TOP.has(k)) && (!o.hookSpecificOutput || (Object.keys(o.hookSpecificOutput).every((k) => CODEX_HSO.has(k)) && o.hookSpecificOutput.hookEventName === "UserPromptSubmit"));

test("hook (Codex and unknown clients): only fields Codex accepts, even when CLAUDECODE leaks in", () => {
  const codex = { extra: { turn_id: "t1", session_id: "s", model: "m", cwd: "/", transcript_path: null, permission_mode: "default" } };
  for (const p of ["xqc zerg: fix a.js", "xqc gen: fix a.js", "xqc: ", "/xqc-mode:xqc-gen fix a.js"]) {
    for (const [env, o] of [[CLAUDE, codex], [{}, codex], [{}, {}]]) {
      const out = hook(p, env, o);
      assert.ok(codexValid(out), `${p}: ${JSON.stringify(out)}`);
      if (out.decision) assert.ok(out.reason, "Codex ignores a block with no reason");
    }
  }
});

test("hook (Kiro): plain-text context from USER_PROMPT or stdin, gen becomes a verbatim echo, never waits on stdin", () => {
  const ide = runHook("", { env: { USER_PROMPT: "xqc zerg: fix a.js" }, args: ["--format", "kiro"], stdin: "" });
  assert.match(ide, /^xqc-mode: the user ran xqc[\s\S]*<xqc_prompt level="zerg">/);
  assert.match(runHook("", { env: { USER_PROMPT: "xqc gen: fix a.js" }, stdin: "" }), /^xqc-mode: Reply with exactly the text below[\s\S]*```text\n[\s\S]*fix a\.js/, "auto-detects Kiro from USER_PROMPT");
  const cli = runHook("", { args: ["--format=kiro"], stdin: JSON.stringify({ hook_event_name: "UserPromptSubmit", cwd: "/", session_id: "s", prompt: "xqc rage: fix a.js" }) });
  assert.match(cli, /level="rage"/);
  assert.match(runHook("", { env: { USER_PROMPT: "xqc 999: x" }, args: ["--format", "kiro"], stdin: "" }), /^xqc-mode: do not act on this message\. Tell the user: xqc-mode: agent cap/);
  assert.equal(runHook("", { env: { USER_PROMPT: "hello" }, args: ["--format", "kiro"], stdin: "" }), "");
  // stdin left open (no input ever arrives): with USER_PROMPT set the hook must not block on it
  const t = Date.now();
  const r = spawnSync(process.execPath, ["-e", `const c=require("child_process").spawn(process.execPath,[${JSON.stringify(HOOK)},"--format","kiro"],{env:{...process.env,USER_PROMPT:"xqc: fix a.js"},stdio:["pipe","pipe","inherit"]});let o="";c.stdout.on("data",d=>o+=d);c.on("close",()=>{console.log(o.length>0?"ok":"empty");process.exit(0)})`], { env: BASE_ENV, encoding: "utf8", timeout: 5000 });
  assert.equal(r.stdout.trim(), "ok");
  assert.ok(Date.now() - t < 4000);
});

test("hook: fresh phrasing per prompt id, stable for the same id, deterministic without ids", () => {
  const p = "xqc: Add a dark mode toggle to the settings page. Persist it in localStorage. Add tests.";
  const ctx = (extra) => hook(p, CLAUDE, { extra }).hookSpecificOutput.additionalContext;
  const outs = new Set(["a", "b", "c", "d", "e", "f"].map((id) => ctx({ prompt_id: id })));
  assert.ok(outs.size >= 3, "prompt ids should vary the phrasing");
  assert.equal(ctx({ prompt_id: "a" }), ctx({ prompt_id: "a" }));
  assert.equal(ctx({}), ctx({}));
  assert.notEqual(hook(p, {}, { extra: { turn_id: "t1" } }).hookSpecificOutput.additionalContext, hook(p, {}, { extra: { turn_id: "t2" } }).hookSpecificOutput.additionalContext);
});
