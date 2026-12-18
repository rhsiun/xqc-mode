#!/usr/bin/env node
// xqc-mode: rewrite a normal prompt in xQc's live-dictation prompting style, or translate one back.
// Zero dependencies. Node >= 18. Unofficial fan project, not affiliated with xQc.
//
//   xqc "add dark mode to the settings page"            # cook level (default)
//   xqc -l zerg -a 12 --both "build a pong game ..."    # Dec 13-16 era, departments, with translator block
//   echo "..." | xqc --reverse                          # xQc-speak -> clean prompt
//
// Every user sentence is carried through verbatim (only the lead-in is restyled), so numbers, names,
// paths, code spans and quoted strings survive. Style is added around the content, never inside it.

import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";

export const VERSION = "0.1.0";
export const LEVELS = ["lockin", "cook", "zerg", "rage"];
export const CENSOR = ["pg", "bleep", "raw"];

// ---------- seeded randomness (same input -> same output unless --seed changes) ----------
function hash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0;
  return h;
}
function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
  };
}

// ---------- parsing ----------
const ABBREV = /\b(e\.g|i\.e|etc|vs|approx|fig|no|mr|ms|dr)\.$/i;

export function splitSentences(text) {
  const lines = String(text).replace(/\r/g, "").split("\n");
  const out = [];
  let buf = "";
  const flush = () => { if (buf.trim()) out.push(buf.trim()); buf = ""; };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (bullet) { flush(); out.push(bullet[1].trim()); continue; }
    if (/^```/.test(line)) { flush(); continue; }
    buf += (buf ? " " : "") + line;
    if (/[.!?:]$/.test(line) && !ABBREV.test(line)) flush();
  }
  flush();
  // split paragraphs into sentences; keep code spans, quotes, URLs and decimals intact
  // masking is 1:1 in length, so split offsets found on the masked string slice the original exactly
  const sentences = [];
  for (const chunk of out) {
    const masked = chunk.replace(/`[^`]*`|"[^"]*"|https?:\/\/\S+|\b\S+\.\S+\b/g, (m) => m.replace(/[.!?]/g, "\u0000"));
    const re = /[.!?]+\s+(?=[A-Za-z0-9"'`(\[])/g;
    let start = 0;
    for (const m of masked.matchAll(re)) {
      const before = chunk.slice(Math.max(0, m.index - 6), m.index + 1);
      if (/\b(?:e\.g|i\.e|etc|vs|approx|mr|ms|dr)\.$/i.test(before)) continue;
      const end = m.index + m[0].trimEnd().length;
      sentences.push(chunk.slice(start, end).trim());
      start = m.index + m[0].length;
    }
    sentences.push(chunk.slice(start).trim());
  }
  return sentences.filter(Boolean);
}

const VERBS = new Set(("add build create make fix refactor write implement update remove delete change set use move rename " +
  "test run deploy generate design migrate convert optimize improve review check find investigate debug document " +
  "explain summarize research draft replace ensure keep include support handle return show display render model " +
  "scaffold integrate wire hook split merge clean port upgrade install configure list analyze compare plan give put " +
  "send open launch ship rewrite translate polish tune profile benchmark cache validate parse extract load save store " +
  "fetch call expose bump pin lint format sort filter group map reduce train evaluate label tag style animate " +
  "draw sketch prototype mock stub monitor alert log trace audit secure harden encrypt verify reproduce triage " +
  "organize restructure simplify reduce increase decrease limit cap throttle retry schedule automate script " +
  "export import upload download sync publish release package containerize dockerize provision teach learn " +
  "read go start stop try get let replicate spawn swap").split(" "));

const NEG_RE = /^(?:please\s+)?(?:don't|do not|dont|never|no need to|avoid|stop|no)\b/i;
const ONLY_RE = /^(?:(?:please\s+)?only|just)\b/i;

export function classify(sentence) {
  let s = sentence.trim().replace(/^(?:please|pls|kindly)[,\s]+/i, "");
  if (NEG_RE.test(sentence.trim())) return { kind: "fence", text: s };
  if (ONLY_RE.test(s) && !/^just\s+(?:a|an|the)\b/i.test(s)) return { kind: "only", text: s };
  let m;
  if ((m = s.match(/^(?:can|could|would|will)\s+you\s+(?:please\s+)?(.+?)\??$/i))) return { kind: "task", text: m[1] };
  if ((m = s.match(/^(?:i\s+(?:need|want|would like|'d like)|i'd\s+like)\s+(?:you\s+)?to\s+(.+)$/i))) return { kind: "task", text: m[1] };
  if ((m = s.match(/^(?:i\s+(?:need|want))\s+(.+)$/i))) return { kind: "want", text: m[1] };
  if ((m = s.match(/^(?:let's|lets|we\s+(?:need|should|have)\s+to|we\s+should)\s+(.+)$/i))) return { kind: "task", text: m[1] };
  const first = (s.match(/^[A-Za-z']+/) || [""])[0].toLowerCase();
  if (VERBS.has(first)) return { kind: "task", text: s };
  if (/^(?:it|this|that|the|our|my|we|there|currently|right now)\b/i.test(s) && /\b(?:is|are|was|keeps?|doesn't|does not|fails?|broke|crash)/i.test(s))
    return { kind: "problem", text: s };
  return { kind: "context", text: s };
}

function lowerFirst(s) {
  if (/^[A-Z][A-Z0-9_]/.test(s) || /^[`"'/]/.test(s) || /^I\b/.test(s)) return s;
  return s.charAt(0).toLowerCase() + s.slice(1);
}
function upperFirst(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function endPunct(s) { return /[.!?]$/.test(s) ? s : s + "."; }
function stripEnd(s) { return s.replace(/[.!?]+$/, ""); }

const DOMAINS = [
  ["game", /\b(game|player|level|enemy|enemies|boss|roblox|unity|unreal|ue5|godot|sprite|npc|gameplay|multiplayer|pong|platformer|shooter)\b/i],
  ["web", /\b(website|web ?app|page|frontend|react|vue|svelte|next\.?js|css|html|tailwind|button|navbar|landing|dashboard|ui|ux|component)\b/i],
  ["infra", /\b(deploy|pipeline|ci|cd|docker|kubernetes|k8s|terraform|cdk|cloudformation|aws|lambda|ecs|ec2|s3|helm|infra)\b/i],
  ["data", /\b(data|dataset|sql|query|etl|csv|parquet|analytics|metrics|chart|warehouse|spark|pandas)\b/i],
  ["ml", /\b(model training|fine-?tune|llm|embedding|classifier|neural|pytorch|tensorflow|inference|eval)\b/i],
  ["backend", /\b(api|endpoint|server|backend|database|db|auth|service|grpc|rest|graphql|queue|cache)\b/i],
  ["docs", /\b(readme|docs?|documentation|blog|essay|email|write-?up|post|article|summary)\b/i],
];
export function detectDomain(text) {
  for (const [name, re] of DOMAINS) if (re.test(text)) return name;
  return "general";
}

const DEPTS = {
  game: [["debugging", /\b(bug|fix|crash|test|debug|broken|glitch|error)\b/i], ["models", /\b(model|mesh|blender|asset|character|texture|3d)\b/i],
         ["visuals", /\b(ui|hud|menu|light|lighting|color|visual|effect|vfx|shader|art|animation|look)\b/i], ["functionality", /./]],
  default: [["testing", /\b(test|tests|bug|fix|debug|flaky|regression|verify)\b/i], ["infra", /\b(deploy|ci|pipeline|docker|aws|cdk|infra|terraform)\b/i],
            ["frontend", /\b(ui|css|page|button|layout|style|component|frontend|design|animation|color|dark mode)\b/i],
            ["backend", /\b(api|endpoint|server|db|database|auth|backend|query|cache|schema)\b/i],
            ["data", /\b(data|csv|sql|etl|metrics|chart|analytics)\b/i], ["docs", /\b(readme|docs?|document|comment|changelog)\b/i],
            ["research", /\b(research|investigate|compare|find out|look into|benchmark)\b/i], ["build", /./]],
};
function deptFor(domain, text) {
  for (const [name, re] of DEPTS[domain === "game" ? "game" : "default"]) if (re.test(text)) return name;
  return "build";
}

// facts every rewrite must keep: used by tests and the translator block
export function extractFacts(text) {
  const facts = new Set();
  const add = (re) => { for (const m of String(text).matchAll(re)) facts.add(m[0]); };
  add(/`[^`]+`/g);
  add(/"[^"]+"/g);
  add(/https?:\/\/[^\s)]+/g);
  add(/(?:\.{0,2}\/)?[\w.-]+\/[\w./-]+|\b[\w-]+\.(?:js|mjs|ts|tsx|jsx|py|rs|go|java|kt|rb|json|ya?ml|toml|md|css|html|sql|sh|tf)\b/g);
  add(/\b\d+(?:\.\d+)?\s?(?:%|ms|s|px|em|rem|kb|mb|gb|tb|fps|tps|rps|x|k|m)?\b/gi);
  return [...facts];
}

// ---------- phrase banks (adapted from the Dec 2026 streams; see references/phrasebook.md) ----------
const CURSE = {
  pg:    { out: "fudge", adj: "freaking", stuff: "stuff" },
  bleep: { out: "[ __ ]", adj: "[ __ ]", stuff: "[ __ ]" },
  raw:   { out: "shit", adj: "fucking", stuff: "shit" },
};

const BANK = {
  opener: {
    lockin: ["Okay. Lock in.", "Okay, listen.", "Okay. Simple concept, right?"],
    cook: ["Okay. Okay. It's time for us to cook.", "Okay okay okay. So listen.", "Big mode. Okay. Okay.",
           "Okay, listen. Simple concept, right?", "Okay. We're cooking. Listen."],
    zerg: ["Okay. Me and you here, this is the board of directors table, okay? Here we decide, and you spread the work out.",
           "Okay, listen. We're a studio now. We're going to work in multiple departments.",
           "Okay. You are the orchestrator. You're the main base, and you're going to send the drones out."],
    rage: ["OKAY. LISTEN.", "Okay, I need you to absolutely lock in, because I'm not saying this twice.",
           "Okay. Buddy. Listen to me."],
  },
  yap: ["I'm about to yap for a while. You need to listen. You have to do all of it.",
        "Now I need you to lock in and really listen to what I say."],
  first: ["I want you to", "So, I want you to", "Okay, I want you to"],
  next: ["Also, I want you to", "And then I want you to", "Now then, I want you to", "Oh, and I want you to", "Next thing, I want you to"],
  nextPlain: ["Also,", "And then,", "Now then,", "By the way,", "Oh, and"],
  problem: ["Okay, so here's the problem.", "I have a big problem.", "Listen, here's what's going on."],
  context: ["For more context,", "So the whole point is,", "And", "Like,"],
  want: ["I want", "What I want is", "Now, I want"],
  filler: ["Um,", "Uh,", "Like,"],
  tag: [" Right?", " You know what I mean?", " Right?"],
  explain: ["Now, what I mean by that is,", "And what I mean by that,"],
  sorry: ["Sorry, I'm rambling.", "Hold up.", "Wait. Okay. Yeah."],
  fenceTail: ["We're not doing that.", "Not doing that.", "We are NOT doing that."],
  onlyTail: ["That's it. Lock in on that.", "Only that, okay?", "Nothing else."],
  simple: ["Don't overcook it. Keep it simple, right? It's the bones, man.", "Start small. We expand from there. Don't overcook.",
           "Don't overcook it. Make it kind of simple."],
  git: ["Also, do the git thing first. Get what we have right now, because it might be bad and we might have to go back to the old version.",
        "And make sure you get this first, the git thing, so if it's bad we can revert."],
  verify: {
    game: ["Then launch a playtest so I can play it and see it myself.", "And spawn me in so I can play it and get a feel for it."],
    web: ["Then spin it up and give me the link so I can click around and see it.", "And open it up for me so I can see it with my own eyes."],
    tests: ["Run the tests. I want to see them pass. Show me proof.", "And run the tests, show me they pass, don't just tell me."],
    general: ["And show me proof. Little updates, screenshots, whatever, so I know where my tokens are going.",
              "And when you're done, show me the result so I can judge it."],
  },
  swarm: {
    lockin: ["Swarm it a little if you need to, but lock in on this."],
    cook: ["And swarm it. Sub-agents for the parts that don't step on each other. Bang, bang, bang, everybody's in line.",
           "And swarm it hard with the sub-agents on the parts that can run at the same time.",
           "Swarm all that. Everything that can go in parallel, put a guy on it."],
    rage: ["JUST SWARM THE {OUT} OUT OF THIS AND STOP WASTING MY TIME.", "SWARM IT. Swarm it. Swarm it. Hit the work, buddy."],
  },
  budget: ["Don't worry about the tokens. I have the money for the tokens.", "I'm not pinching pennies on my tokens.",
           "Swarm until we're out of tokens, which is never."],
  threat: ["You're almost about to get fired, so be careful.", "This is your last warning.", "Melt some CPUs or I'm going to melt yours.",
           "Every single guy that works on this is getting fired unless you impress me."],
  closer: {
    lockin: ["Lock in.", "Go.", "And make no mistakes."],
    cook: ["And make no mistakes.", "Bang. Finished.", "Impress me.", "Lock in. And swarm all that.", "Get cooking on that and I'll see you at your next checkpoint."],
    zerg: ["Z it, swarm it, cook it, and then I'll give you feedback.", "Get cooking on that, zerg it hard, and I'll see you at your next checkpoint.", "Now then, zerg it. Go."],
    rage: ["Impress me.", "GO.", "Bang. Finished. Make no mistakes."],
  },
};

const FILLER_RATE = { lockin: 0.05, cook: 0.22, zerg: 0.16, rage: 0.12 };
const TAG_RATE = { lockin: 0.05, cook: 0.3, zerg: 0.22, rage: 0.15 };

// ---------- rewrite: normal -> xQc ----------
export function rewrite(prompt, opts = {}) {
  const text = String(prompt ?? "").trim();
  if (!text) throw new Error("prompt must be a non-empty string");
  const level = LEVELS.includes(opts.level) ? opts.level : "cook";
  const censor = CENSOR.includes(opts.censor) ? opts.censor : "pg";
  const agents = Number.isFinite(+opts.agents) && +opts.agents > 0 ? Math.floor(+opts.agents) : level === "zerg" ? 20 : 4;
  const R = rng(opts.seed !== undefined ? hash(String(opts.seed)) : hash(text + level));
  const C = CURSE[censor];
  const domain = detectDomain(text);
  const items = splitSentences(text).map(classify);
  const tasks = items.filter((i) => i.kind === "task" || i.kind === "want");
  const codeish = /\b(code|function|class|file|repo|refactor|fix|bug|endpoint|api|component|script|module|test|migrat|deploy|build|implement|schema)\b/i.test(text);
  const hasTests = /\btests?\b|\bunit\b|\bspec\b/i.test(text);
  const wantsPolish = /\b(polish|beautiful|pretty|stunning|detailed|photoreal|production[- ]ready)\b/i.test(text);

  const out = [];
  const say = (s) => out.push(s);
  const filler = () => (R.chance(FILLER_RATE[level]) ? R.pick(BANK.filler) + " " : "");
  const lead2 = (f, l) => (f ? f + lowerFirst(l) : l);
  const tag = () => (R.chance(TAG_RATE[level]) ? R.pick(BANK.tag) : "");

  say(R.pick(BANK.opener[level]));
  if (items.length >= 4 && level !== "lockin") say(R.pick(BANK.yap));

  let taskIdx = 0;
  let saidSorry = false;
  const fences = [];
  const deptPlan = [];
  for (const it of items) {
    const body = stripEnd(it.text);
    switch (it.kind) {
      case "task": {
        const lead = taskIdx === 0 ? R.pick(BANK.first) : R.pick(BANK.next);
        let line = `${lead2(filler(), lead)} ${lowerFirst(body)}.`;
        if (level === "rage" && taskIdx === 0) line = shout(line);
        say(line + tag());
        deptPlan.push([deptFor(domain, body), body]);
        taskIdx++;
        break;
      }
      case "want": {
        const lead = taskIdx === 0 ? R.pick(BANK.want) : R.pick(BANK.nextPlain) + " " + R.pick(BANK.want).toLowerCase();
        say(`${lead2(filler(), lead)} ${lowerFirst(body)}.${tag()}`);
        deptPlan.push([deptFor(domain, body), body]);
        taskIdx++;
        break;
      }
      case "fence":
        fences.push(body);
        say(`${upperFirst(body)}. ${R.pick(BANK.fenceTail)} ${upperFirst(body)}.`);
        break;
      case "only":
        fences.push(body);
        say(`${upperFirst(body)}. ${R.pick(BANK.onlyTail)}`);
        break;
      case "problem":
        say(`${R.pick(BANK.problem)} ${endPunct(body)}`);
        break;
      default: {
        const lead = taskIdx === 0 && out.length <= 2 ? "" : R.pick(BANK.context) + " ";
        say(`${lead2(filler(), lead)}${lead ? lowerFirst(body) : body}.${tag()}`);
      }
    }
    if (!saidSorry && level !== "lockin" && taskIdx >= 2 && R.chance(0.35)) { say(R.pick(BANK.sorry)); saidSorry = true; }
  }
  if (taskIdx === 0 && level !== "lockin") say(R.pick(["So yeah, do that.", "Just do that. Simple."]));

  if (!wantsPolish && level !== "rage") say(R.pick(BANK.simple));
  if (codeish && level !== "lockin") say(R.pick(BANK.git));

  if (level === "zerg") {
    const byDept = new Map();
    for (const [d, t] of deptPlan) byDept.set(d, [...(byDept.get(d) || []), t]);
    const routes = [...byDept.entries()].map(([d, ts]) => `the ${d} guys on ${ts.length === 1 ? "that " + shortRef(ts[0]) : "those " + ts.length + " things"}`);
    if (routes.length > 1) say(`Spread the work into departments. Put ${joinList(routes)}.`);
    say(`Now zerg it. Zerging is swarming times ten. Up to ${agents} agents, not more than that, because my computer can't handle it. Only split the stuff that doesn't step on each other.`);
    say(R.pick(["And self-audit with a new agent, over and over, until it's actually good.", "Then hill climb loop it, and have a fresh agent self-audit until it can't find anything wrong."]));
    say("And give me a checkpoint, a screenshot of your progress, so I can see who needs to be fired.");
  } else if (level === "rage") {
    say(R.pick(BANK.swarm.rage).replace("{OUT}", C.out.toUpperCase()));
    say(R.pick(BANK.threat));
    say(`Max ${agents} agents though. Not more than that.`);
  } else {
    say(R.pick(BANK.swarm[level]));
    say(`Up to ${agents} agents, not more than that.`);
  }

  if (level === "cook" || level === "rage") if (R.chance(0.6)) say(R.pick(BANK.budget));

  const vkey = domain === "game" ? "game" : hasTests ? "tests" : domain === "web" ? "web" : codeish ? "tests" : "general";
  say(R.pick(BANK.verify[vkey]));
  say(R.pick(BANK.closer[level]));

  let result = out.join(" ").replace(/\s+/g, " ").replace(/(?<!\.)\.\.(?!\.)/g, ".").trim();
  if (level === "rage") result = result.replace(/\b(STOP WASTING MY TIME|LISTEN|GO)\b/g, (m) => m); // caps already in bank
  if (censor !== "pg") result = result.replace(/\bfreaking\b/g, C.adj);

  if (opts.both) result += "\n\n" + translatorBlock(items, { agents, vkey, codeish, domain, fences });
  return result;
}

// he shouts the back half of a line (the captions show it in caps); protect code, paths and quotes
function shout(line) {
  const words = line.split(" ");
  const from = Math.max(2, Math.floor(words.length / 2));
  let inCode = false;
  return words.map((w, i) => {
    const ticks = (w.match(/`/g) || []).length;
    const protectedWord = inCode || ticks > 0 || /["/\\]|\w\.\w|\d/.test(w);
    if (ticks % 2 === 1) inCode = !inCode;
    return i >= from && !protectedWord ? w.toUpperCase() : w;
  }).join(" ");
}
function shortRef(t) {
  const words = t.replace(/[`"]/g, "").split(/\s+/).slice(0, 6).join(" ");
  return `"${words}${t.split(/\s+/).length > 6 ? "..." : ""}"`;
}
function joinList(a) { return a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }

const DONE = {
  game: "a playable build launched for a playtest",
  web: "the app running locally with the change visible",
  tests: "tests run and passing, with the output shown",
  general: "the result shown (output, screenshot or summary)",
};
function translatorBlock(items, { agents, vkey, codeish, fences }) {
  const tasks = items.filter((i) => ["task", "want"].includes(i.kind)).map((i) => upperFirst(stripEnd(i.text)));
  const ctx = items.filter((i) => ["context", "problem"].includes(i.kind)).map((i) => endPunct(i.text));
  const lines = ["--- translator: what the agent should actually do ---"];
  if (ctx.length) lines.push("Context: " + ctx.join(" "));
  if (tasks.length) { lines.push("Tasks:"); tasks.forEach((t, i) => lines.push(`  ${i + 1}. ${t}.`)); }
  if (fences.length) { lines.push("Hard constraints:"); fences.forEach((f) => lines.push(`  - ${upperFirst(f)}.`)); }
  lines.push(`Parallelism: run independent subtasks in parallel subagents (max ${agents}); keep dependent work serial.`);
  lines.push("Scope: smallest working version first; no extras that were not asked for.");
  if (codeish) lines.push("Safety: commit a checkpoint before risky changes so it can be reverted.");
  lines.push(`Done when: ${DONE[vkey]}.`);
  return lines.join("\n");
}

// ---------- reverse: xQc-speak -> clean prompt (the "translator" he asked for on Dec 13) ----------
const SLANG = [
  [/\bzerg(?:ing|ed)?(?: it)?\b|\bswarming times (?:ten|10)\b/i, "Use many parallel subagents for independent subtasks (heavier than 'swarm'); respect any agent cap stated."],
  [/\b(?:mega |super |ultra |mass |hyper)?swarm(?:ed|ing)?\b|\bsub-?agents out the wazoo\b/i, "Split independent subtasks across parallel subagents; keep dependent work serial."],
  [/\b(?:don'?t|do not|no) overcook\b|\bovercook(?:ed|ing)?\b/i, "Keep scope minimal; no unrequested features or polish."],
  [/\b(?:mega |hyper|ultra )?cook(?:ing)?\b|\bcook mode\b/i, "Work autonomously through the task without stopping to ask unless blocked."],
  [/\block(?: it)? in\b/i, "Focus only on the named target; do not drift into other work."],
  [/\bmake no mistakes\b|\bdon'?t make any mistakes\b/i, "Verify the result (run tests/checks) before reporting done."],
  [/\bdo the git thing\b|\bkeep git+ing\b|\bget (?:this|what we have)\b/i, "Commit a checkpoint before risky changes so they can be reverted."],
  [/\b(?:gauntlet|hill ?climb) loop\b|\bself-?audit\b/i, "Iterate against the reference; have a fresh reviewer compare and stop when it finds no meaningful difference."],
  [/\bhallucinate\b|\bgo wild\b|\bimpress me\b/i, "Creative license: propose and prototype new ideas, clearly labeled as unrequested."],
  [/\bthe bones\b|\bstart small\b/i, "Build the functional core first; polish later."],
  [/\bshowroom\b|\bshow (?:me )?proof\b|\bscreenshot\b|\bcheckpoint\b/i, "Report progress with visible proof (screenshots, output) at checkpoints."],
  [/\blaunch (?:a |the )?(?:playtest|play ?test|game)\b|\bspawn me in\b|\bso i can (?:play|see|try)\b/i, "Finish with a runnable build the user can try."],
  [/\btell the other guys\b|\bthe other chats\b/i, "Propagate this instruction to all other active agents/sessions."],
  [/\borchestrator\b|\bmain base\b|\bhive ?mind\b|\bboard of directors\b|\bdepartments?\b/i, "Act as a single coordinator: break work down, route it to workers, report in one place."],
  [/\byou'?re fired\b|\bon the bench\b/i, "Discard the rejected output and redo it (do not delete unrelated work)."],
];
const FILLER_WORDS = /\b(?:um+|uh+|erm|okay(?:,? okay)*|ok|alright|bro|buddy|brother|chat|bang(?:,? bang)*|bam|yeah|anyway)\b[,.!]*\s*/gi;
const HYPE = /\b(tokens?|fired|melt|cpus?|last warning|impress me|full send|bang|let'?s go|\$\d|money|pinching|wazoo|everybody'?s in line|swarm it|zerg it|lock in\.?$|make no mistakes|stop wasting my|i'?m not saying this|you need to listen|yap|board of directors|you are the orchestrator|time (?:for us )?to cook|we'?re cooking|big mode|simple concept)\b/i;
const TAGS = /\s*(?:,\s*)?(?:right\?|you know what i mean\??|if you know what i mean\.?|you understand\??|understood\??|like like|sorry,? i'?m rambling\.?|hold up\.?)/gi;

export function unxqc(input) {
  const raw = String(input ?? "").trim();
  if (!raw) throw new Error("text must be a non-empty string");
  const rules = [];
  for (const [re, rule] of SLANG) if (re.test(raw) && !rules.includes(rule)) rules.push(rule);
  const caps = [...raw.matchAll(/\b(?:up to|max(?:imum)?|not more than|cap(?:ped)? at|all the way to)\s+(\d+)\s+(?:agents?|instances?|sub-?agents?)/gi)].map((m) => m[0]);

  const seen = new Set();
  const tasks = [];
  const fences = [];
  const ctx = [];
  for (let s of splitSentences(raw)) {
    s = s.replace(TAGS, "").replace(FILLER_WORDS, "").replace(/\s+/g, " ").trim();
    // drop hype clauses, keep the rest of the sentence
    s = s.split(/,\s+|\s+and\s+(?=(?:swarm|zerg|make no|lock|cook|bang|impress|go\b|melt|don'?t worry))/i)
      .filter((c) => !HYPE.test(c) || /\d/.test(c) && !/\b(?:agents?|instances?)\b/i.test(c))
      .join(", ").replace(/^[,\s]+|[,\s]+$/g, "");
    if (!s || s.split(" ").length < 2) continue;
    const bare = s.replace(/\b(?:up to|max(?:imum)?|not more than|cap(?:ped)? at|all the way to)\s+\d+\s+(?:agents?|instances?|sub-?agents?)/gi, "").replace(/[^a-z]/gi, "");
    if (!bare) continue; // the cap is reported under Limits
    if (s.split(" ").length <= 4 && SLANG.some(([re]) => re.test(s))) continue; // slang-only line -> working rule
    if (/[A-Z]{4,}/.test(s) && s === s.toUpperCase()) s = s.charAt(0) + s.slice(1).toLowerCase();
    const key = s.toLowerCase().replace(/[^a-z0-9 ]/g, "");
    if (seen.has(key)) continue;
    seen.add(key);
    const c = classify(s);
    const body = upperFirst(stripEnd(c.text.replace(/^(?:so|and|also|now then|then|now|oh and|by the way),?\s+/i, "")));
    if (!body) continue;
    if (c.kind === "fence" || c.kind === "only" || (c.kind === "context" && /\bonly\b/i.test(body))) fences.push(body);
    else if (c.kind === "task" || c.kind === "want") tasks.push(/^(?:i|we)\b/i.test(c.text) ? body : body);
    else ctx.push(endPunct(body));
  }
  const lines = [];
  if (ctx.length) lines.push("Context: " + ctx.join(" "));
  if (tasks.length) { lines.push("Tasks:"); tasks.forEach((t, i) => lines.push(`${i + 1}. ${t}.`)); }
  if (fences.length) { lines.push("Constraints:"); fences.forEach((f) => lines.push(`- ${f}.`)); }
  if (caps.length) lines.push("Limits: " + caps.join("; ") + ".");
  if (rules.length) { lines.push("Working rules (decoded from slang):"); rules.forEach((r) => lines.push(`- ${r}`)); }
  return lines.join("\n") || raw;
}

// ---------- CLI ----------
const HELP = `xqc-mode ${VERSION}: prompt like xQc (unofficial)

Usage: xqc [options] [prompt...]      (reads stdin when no prompt is given)

  -l, --level <lvl>   lockin | cook (default) | zerg | rage
  -a, --agents <n>    agent cap to state (default 4; zerg 20)
  -s, --seed <x>      change the random phrasing (same input + seed = same output)
      --censor <c>    pg (default) | bleep ("[ __ ]", like the captions) | raw
  -b, --both          append the translator block (what the agent should actually do)
  -r, --reverse       translate xQc-speak back into a clean prompt
  -j, --json          print JSON {text, level, domain, facts}
  -h, --help          show this help
`;

export function parseArgs(argv) {
  const o = { level: "cook", censor: "pg", words: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => { if (i + 1 >= argv.length) throw new Error(`${a} needs a value`); return argv[++i]; };
    if (a === "-l" || a === "--level") o.level = val();
    else if (a === "-a" || a === "--agents") o.agents = val();
    else if (a === "-s" || a === "--seed") o.seed = val();
    else if (a === "--censor") o.censor = val();
    else if (a === "-b" || a === "--both") o.both = true;
    else if (a === "-r" || a === "--reverse") o.reverse = true;
    else if (a === "-j" || a === "--json") o.json = true;
    else if (a === "-h" || a === "--help") o.help = true;
    else if (a === "--") { o.words.push(...argv.slice(i + 1)); break; }
    else o.words.push(a);
  }
  if (!LEVELS.includes(o.level)) throw new Error(`unknown level "${o.level}" (use ${LEVELS.join(", ")})`);
  if (!CENSOR.includes(o.censor)) throw new Error(`unknown censor "${o.censor}" (use ${CENSOR.join(", ")})`);
  return o;
}

function main() {
  let o;
  try { o = parseArgs(process.argv.slice(2)); } catch (e) { process.stderr.write(e.message + "\n\n" + HELP); process.exit(2); }
  if (o.help) { process.stdout.write(HELP); return; }
  let input = o.words.join(" ");
  if (!input.trim() && !process.stdin.isTTY) input = readFileSync(0, "utf8");
  if (!input.trim()) { process.stderr.write(HELP); process.exit(2); }
  const text = o.reverse ? unxqc(input) : rewrite(input, o);
  if (o.json) process.stdout.write(JSON.stringify({ text, level: o.reverse ? "reverse" : o.level, domain: detectDomain(input), facts: extractFacts(input) }, null, 2) + "\n");
  else process.stdout.write(text + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
