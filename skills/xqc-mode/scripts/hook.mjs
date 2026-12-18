#!/usr/bin/env node
// xqc-mode prompt-submit hook. One script for every client that has a prompt hook, shipped inside the skill so a
// skills-only install carries it too.
//   Claude Code  hooks/hooks.json (UserPromptSubmit), loaded with the plugin
//   Codex        the same hooks/hooks.json, loaded with the plugin (or the snippet install.sh prints, for ~/.codex/hooks.json)
//   Kiro         .kiro/hooks/xqc-mode.json (trigger UserPromptSubmit), written by install.sh, run with --format kiro
//
//   "xqc[ options]: <prompt>"      -> adds the xQc'd prompt to the model's context; the model acts on it in this chat.
//   "xqc gen[ options]: <prompt>"  -> Claude Code and Codex: blocks the prompt and shows the xQc'd prompt, no model turn.
//                                     Kiro (whose block text only shows in the hook panel): the model prints it verbatim.
//   "/xqc-mode:xqc ..." and "/xqc-mode:xqc-gen ..." are handled the same way.
// Any other message passes through untouched, and on any internal error the hook exits 0 with no output, so it
// never breaks a prompt it does not own. Defaults: env XQC_LEVEL, XQC_SHOW, XQC_ENGINE.
//
// --format claude | codex | portable | kiro | auto (default). auto: Codex if stdin has turn_id, Claude Code if
// CLAUDECODE=1, Kiro if the prompt came in USER_PROMPT, else portable (the JSON subset Claude Code and Codex share).
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const fmtArg = argv.find((a) => a.startsWith("--format="))?.slice(9) ?? (argv.includes("--format") ? argv[argv.indexOf("--format") + 1] : "auto");

// The Kiro IDE passes the prompt in USER_PROMPT and may leave stdin open, so never wait on stdin in that case.
const fromEnv = typeof process.env.USER_PROMPT === "string";
let input = null;
if (!fromEnv && !process.stdin.isTTY) { try { input = JSON.parse(readFileSync(0, "utf8")); } catch {} }
const prompt = fromEnv ? process.env.USER_PROMPT : typeof input?.prompt === "string" ? input.prompt : "";

try {
  const { decide, mightBeDirective } = await import(pathToFileURL(join(HERE, "directive.mjs")).href);
  if (!mightBeDirective(prompt)) process.exit(0); // cheap exit before any real work
  const r = decide(prompt, { env: process.env, skillPath: join(HERE, "..", "SKILL.md"), seed: seedFor(input) });
  if (!r) process.exit(0);
  emit(r, resolveFormat(fmtArg));
} catch (e) {
  process.stderr.write(`xqc-mode hook: ${e?.message || e}\n`);
  process.exit(0);
}

// Fresh phrasing per prompt: Claude Code sends prompt_id, Codex turn_id; Kiro only a session id (or nothing), so add the time.
function seedFor(inp) {
  const id = inp && typeof inp === "object" ? inp.prompt_id || inp.turn_id : undefined;
  if (typeof id === "string" && id) return id;
  if (fromEnv || (inp && typeof inp.session_id === "string")) return `${inp?.session_id || "kiro"}:${Date.now()}`;
  return undefined; // no ids at all: deterministic, same prompt gives the same rewrite
}

function resolveFormat(f) {
  if (f && f !== "auto") return f;
  if (input && typeof input === "object" && "turn_id" in input) return "codex";
  if (process.env.CLAUDECODE === "1") return "claude";
  if (fromEnv) return "kiro";
  return "portable";
}

function emit(r, format) {
  const json = (o) => { process.stdout.write(JSON.stringify(o)); process.exit(0); };
  switch (format) {
    case "claude":
      if (r.action === "block") json({ decision: "block", reason: r.text, hookSpecificOutput: { hookEventName: "UserPromptSubmit", suppressOriginalPrompt: true } });
      json({ hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext: r.text } });
      break;
    case "codex": case "portable":
      // Codex rejects unknown fields (deny_unknown_fields on the output), so nothing beyond these keys
      if (r.action === "block") json({ decision: "block", reason: r.text });
      json({ hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext: r.text } });
      break;
    case "kiro": case "text":
      // plain stdout on exit 0 is added to the agent's context
      process.stdout.write(r.action === "context" ? r.text : r.echo || `xqc-mode: do not act on this message. Tell the user: ${r.text}`);
      process.exit(0);
      break;
    default:
      process.stderr.write(`xqc-mode hook: unknown --format ${format}\n`);
      process.exit(0);
  }
}
