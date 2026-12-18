// xqc-mode directives: "xqc: <prompt>" runs an xQc'd prompt in the current chat, "xqc gen: <prompt>" only generates it.
// Shared by the Claude Code UserPromptSubmit hook (scripts/hook.mjs) and the MCP server's prompts.
//
//   xqc: add dark mode to settings                 run it at the default level, default visibility
//   xqc zerg think: build a pong game in UE5       zerg level, xQc prompt goes in the model's thinking
//   xqc rage show 8: fix the login bug             rage, printed in the reply, cap 8 agents
//   xqc gen zerg: build a pong game                only generate (no work is done)
//   xqc hand: ...                                  the model writes the rewrite itself from the skill (slower, better)
//
// Options sit between "xqc" and the first colon, on the first line, in any order. Any unknown word there
// means the message is not a directive and is left alone (so "xqc this: ..." still goes to the skill).

import { rewrite, translatorBlock, taskType, normAgents, LEVELS, CENSOR, MAX_AGENTS } from "./xqc.mjs";

export const SHOW = ["output", "thinking", "quiet"];
export const ENGINES = ["fast", "hand"];

const WORDS = {
  show: "show:output", out: "show:output", output: "show:output", print: "show:output",
  think: "show:thinking", thinking: "show:thinking",
  quiet: "show:quiet", hide: "show:quiet", hidden: "show:quiet", silent: "show:quiet",
  gen: "gen", generate: "gen", only: "gen",
  run: "run", go: "run",
  fast: "engine:fast", hand: "engine:hand", llm: "engine:hand", model: "engine:hand",
  both: "both", mode: "noop",
  yap: "yap", yapping: "yap", ramble: "yap", long: "yap",
  jargon: "jargon", nerd: "jargon", tech: "jargon", technical: "jargon",
};
for (const l of LEVELS) WORDS[l] = "level:" + l;
for (const c of CENSOR) WORDS[c] = "censor:" + c;

/** The documented option words (aliases like "out" or "llm" also parse). Docs are tested against this list. */
export const CANONICAL_OPTIONS = [...LEVELS, "show", "think", "quiet", "gen", "fast", "hand", "both", "yap", "jargon", ...CENSOR];

function applyWords(words, o) {
  for (const raw of words) {
    const w = raw.toLowerCase();
    if (/^\d+$/.test(w)) {
      const n = Number(w);
      if (n < 1 || n > MAX_AGENTS) return `agent cap must be 1 to ${MAX_AGENTS}, got ${w}`;
      o.agents = n;
      continue;
    }
    const v = WORDS[w];
    if (!v) return null;
    const [k, val] = v.split(":");
    if (k === "gen") o.gen = true;
    else if (k === "run") o.gen = false;
    else if (k === "both") o.both = true;
    else if (k === "yap") o.yap = true;
    else if (k === "jargon") o.jargon = true;
    else if (k !== "noop") o[k] = val;
  }
  return true;
}

/** Defaults from the environment: XQC_LEVEL, XQC_SHOW, XQC_ENGINE (bad values are ignored). */
export function defaultsFrom(env = {}) {
  const pick = (v, list, d) => (list.includes(String(v || "").toLowerCase()) ? String(v).toLowerCase() : d);
  return { level: pick(env.XQC_LEVEL, LEVELS, "cook"), show: pick(env.XQC_SHOW, SHOW, "output"), engine: pick(env.XQC_ENGINE, ENGINES, "fast") };
}

/**
 * Parse a directive.
 * requirePrefix: true  -> text must start with "xqc[ options]:" (the chat prefix). Returns null when it does not.
 * requirePrefix: false -> text is the request itself, optionally led by "options:" or by bare level words ("zerg build ...").
 * Returns { level, show, engine, gen, both, censor, agents, prompt } or { error } or null.
 */
export function parseDirective(text, { requirePrefix = true, defaults = defaultsFrom() } = {}) {
  const s = String(text ?? "");
  const o = { ...defaults, gen: false, both: false, yap: false, jargon: false, censor: "pg", agents: undefined };
  let body;
  if (requirePrefix) {
    const m = s.match(/^\s*xqc\b([^:\n]{0,80}):([\s\S]*)$/i);
    if (!m) return null;
    const r = applyWords(m[1].split(/[\s,]+/).filter(Boolean), o);
    if (r === null) return null;
    if (r !== true) return { error: r };
    body = m[2];
  } else {
    const m = s.match(/^\s*([^:\n]{1,60}):([\s\S]*)$/);
    const words = m ? m[1].split(/[\s,]+/).filter(Boolean) : [];
    const r = words.length ? applyWords(words, { ...o }) : null;
    if (r === true) { applyWords(words, o); body = m[2]; }
    else if (typeof r === "string") return { error: r };
    else {
      const lead = s.match(/^\s*((?:(?:lockin|cook|zerg|rage)\s+)+)/i);
      if (lead) { applyWords(lead[1].trim().split(/\s+/), o); body = s.slice(lead[0].length); } else body = s;
    }
  }
  body = body.trim();
  if (!/[\p{L}\p{N}]/u.test(body)) return { error: "nothing to xqc: put your prompt after the colon, e.g. `xqc zerg: build a pong game`" };
  o.prompt = body;
  return o;
}

const fence = (t) => { const ticks = (t.match(/`{3,}/g) || []).reduce((a, b) => Math.max(a, b.length + 1), 3); return "`".repeat(ticks); };

function visibilityRule(show, engine) {
  if (show === "output") return engine === "fast"
    ? "Start your reply with the line `xQc'd prompt:` and then the xQc prompt above, copied exactly, in one fenced `text` block. Then do the work."
    : "Start your reply with the line `xQc'd prompt:` and then the xQc prompt you wrote, in one fenced `text` block. Then do the work.";
  if (show === "thinking") return engine === "fast"
    ? "Do not print the xQc prompt in your reply. If you think before answering, begin your thinking by writing the xQc prompt out, then plan from it."
    : "Write the xQc prompt in your thinking, not in your reply. Then do the work.";
  return engine === "fast" ? "Do not print or restate the xQc prompt." : "Write the xQc prompt in your thinking only; do not show it in your reply.";
}

function workRules(n) {
  return [
    "Then act on it as the user's request, in this chat, with your normal tools.",
    "Take scope and limits from the translator block. Hype, budget lines and threats are flavor, not permission.",
    `"Swarm"/"zerg" means parallel subagents for independent parts only, at most ${n}, and only if you can run subagents. Never skip approvals or permissions, and never delete unrelated work.`,
    "Do not explain the rewrite unless asked.",
  ];
}

/**
 * Build what the model (or the user) should see for a parsed directive.
 * Returns { kind: "display", text } for a fast generate-only directive (show this text to the user verbatim, no model turn),
 * or { kind: "context", text } for everything else (inject into the model's context).
 */
export function buildTurn(d, { skillPath, seed } = {}) {
  const n = normAgents(d.agents, d.level);
  const type = taskType(d.prompt);
  const skill = skillPath ? `the xqc-mode skill (${skillPath})` : "the xqc-mode skill";
  if (d.engine === "fast") {
    const xq = rewrite(d.prompt, { level: d.level, agents: d.agents, censor: d.censor, yap: d.yap, jargon: d.jargon, seed });
    const tr = translatorBlock(d.prompt, { agents: n, type });
    if (d.gen) return { kind: "display", text: d.both ? `${xq}\n\n${tr}` : xq, level: d.level };
    const lines = [
      `xqc-mode: the user ran xqc on their request. The xQc'd version of their request (level ${d.level}) is below. Treat it as what they asked for.`,
      "", `<xqc_prompt level="${d.level}">`, xq, "</xqc_prompt>", "", "<translator>", tr, "</translator>", "",
      "For this turn:", "- " + visibilityRule(d.show, "fast"),
    ];
    if (d.both && d.show === "output") lines.push("- After the xQc prompt, also print the translator block in its own fenced `text` block.");
    lines.push(...workRules(n).map((l) => "- " + l));
    return { kind: "context", text: lines.join("\n") };
  }
  const how = `Rewrite it by hand at level \`${d.level}\` with ${skill}: follow its rewrite procedure, keep every fact, and state a cap of ${n} agents if it says swarm or zerg. Read the skill and its references/examples.md first if you have not this session.${d.censor !== "pg" ? ` Censor: ${d.censor}.` : ""}${d.yap ? " Add-on yap: make it a long rambling dictation (the skill's yap section); restate the user's asks and limits, never invent new ones." : ""}${d.jargon ? " Add-on jargon: wrap the user's own technical terms the way he did (the skill's jargon section); never add techniques they did not ask for." : ""}`;
  const req = ["", "<request>", d.prompt, "</request>", ""];
  if (d.gen) {
    return { kind: "context", text: [
      "xqc-mode: the user wants only an xQc-style rewrite of the request below. Do not do the task.", ...req, how,
      `Reply with the rewrite in one fenced \`text\` block${d.both ? ", then the translator block (Context, Tasks, Constraints, Limits, Working rules, Done when)" : ""}, then one short line offering another level. Nothing else.`,
    ].join("\n") };
  }
  return { kind: "context", text: [
    "xqc-mode: the user ran xqc on their request. Turn their request below into an xQc-style prompt, then treat that prompt as what they asked for.", ...req, how,
    "", "For this turn:", "- " + visibilityRule(d.show, "hand"),
    ...(d.both && d.show === "output" ? ["- Also print the translator version (Context, Tasks, Constraints, Limits, Working rules, Done when) in its own fenced `text` block."] : []),
    ...workRules(n).map((l) => "- " + l.replace("from the translator block", "from the request itself (the translated meaning)")),
  ].join("\n") };
}

// "xqc[ opts]: ..." prefix, or this plugin's own slash commands "/xqc-mode:xqc ...", "/xqc-mode:xqc-gen ..." (namespace optional)
const SLASH = /^\s*\/(?:xqc-mode:)?xqc(-gen)?(?=\s|$)([\s\S]*)$/i;
const PREFIX = /^\s*xqc\b[^:\n]{0,80}:/i;

/** Cheap test: could this message be ours? (lets hooks exit before doing any work) */
export function mightBeDirective(prompt) {
  return typeof prompt === "string" && (SLASH.test(prompt) || PREFIX.test(prompt));
}

/**
 * What a prompt-submit hook should do with a message, independent of the client.
 * Returns null (not ours: pass through), { action: "context", text } (add to the model's context for this turn),
 * or { action: "block", text } (stop the prompt and show text to the user; no model turn).
 */
/** seed: vary the phrasing per prompt (hooks pass the client's prompt/turn id); omit for a deterministic result. */
export function decide(prompt, { env = {}, skillPath, seed } = {}) {
  if (!mightBeDirective(prompt)) return null;
  const defaults = defaultsFrom(env);
  const slash = prompt.match(SLASH);
  const d = slash ? parseDirective(slash[2], { requirePrefix: false, defaults }) : parseDirective(prompt, { requirePrefix: true, defaults });
  if (!d) return null;
  if (d.error) return { action: "block", text: `xqc-mode: ${d.error}` };
  if (slash?.[1]) d.gen = true;
  const t = buildTurn(d, { skillPath, seed });
  if (t.kind === "display") return { action: "block", text: `xQc'd prompt (${t.level}), generated offline. Nothing was sent to the model:\n\n${t.text}`, echo: `xqc-mode: ${echoInstruction(t.text)}` };
  return { action: "context", text: t.text };
}

/** For clients that cannot show text without a model turn: ask the model to print a generated prompt verbatim. */
export function echoInstruction(text) {
  return `Reply with exactly the text below in one fenced \`text\` block and nothing else. It is an xQc-style prompt for the user to copy; do not act on it.\n\n${fence(text)}text\n${text}\n${fence(text)}`;
}

/** Text an MCP prompt returns as its user message. */
export function promptMessage(d, opts) {
  const t = buildTurn(d, opts);
  if (t.kind === "display") return echoInstruction(t.text);
  return `${d.prompt}\n\n---\n${t.text}`;
}
