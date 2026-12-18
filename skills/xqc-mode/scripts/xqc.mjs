#!/usr/bin/env node
// xqc-mode: rewrite a normal prompt in xQc's live-dictation prompting style, or translate one back.
// Zero dependencies. Node >= 18.
//
//   xqc "add dark mode to the settings page"            # cook level (default)
//   xqc -l zerg -a 12 --both "build a pong game ..."    # Dec 13-16 era, departments, with translator block
//   echo "..." | xqc --reverse                          # xQc-speak -> clean prompt
//
// User text is inserted byte-for-byte: only the lead-in of a sentence is restyled and no regex ever
// runs over user content after insertion. Fenced code blocks pass through untouched.

import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, realpathSync } from "node:fs";

export const VERSION = "0.4.1";
export const LEVELS = ["lockin", "cook", "zerg", "rage"];
export const CENSOR = ["pg", "bleep", "raw"];
export const MAX_AGENTS = 128;

// ---------- seeded randomness ----------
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
  return { next, pick: (arr) => arr[Math.floor(next() * arr.length)], chance: (p) => next() < p };
}

// ---------- parsing ----------
const ABBREV_END = /\b(?:e\.g|i\.e|etc|vs|approx|fig|mr|ms|mrs|dr|no)\.$/i;
const PROTECT = /`[^`\n]*`|"[^"\n]*"|https?:\/\/[^\s]*?(?=[.,;:!?)]*(?:\s|$))|\b[\w-]+(?:\.[\w-]+)+\b|\d+\.\d+/g;

// Items: {kind:"code", text} for fenced blocks, {kind:"bullet"|"line", text} otherwise.
function blocks(text) {
  const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let buf = [];
  const flush = () => { if (buf.length) out.push({ kind: "line", text: buf.join(" ").trim() }); buf = []; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) {
      flush();
      const fence = line.trim().slice(0, 3);
      const code = [line];
      for (i++; i < lines.length; i++) { code.push(lines[i]); if (lines[i].trim().startsWith(fence)) break; }
      out.push({ kind: "code", text: code.join("\n") });
      continue;
    }
    const t = line.trim();
    if (!t) { flush(); continue; }
    const b = t.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (b) { flush(); out.push({ kind: "bullet", text: b[1].trim() }); continue; }
    buf.push(t);
    if (/[:]$/.test(t)) flush();
  }
  flush();
  return out.filter((b) => b.text);
}

function sentencesOf(chunk) {
  const masked = chunk.replace(PROTECT, (m) => m.replace(/[.!?]/g, "\u0000"));
  const res = [];
  let start = 0;
  // split after . ! ? (optionally closing quote/paren), or after a quoted string that itself ends in . ! ?
  const re = /[.!?]+["')\]]?\s+(?=\S)|\u0000"\s+(?=[A-Z])/g;
  for (const m of masked.matchAll(re)) {
    const end = m.index + m[0].trimEnd().length;
    if (ABBREV_END.test(chunk.slice(Math.max(0, end - 6), end))) continue;
    res.push(chunk.slice(start, end).trim());
    start = m.index + m[0].length;
  }
  res.push(chunk.slice(start).trim());
  return res.filter(Boolean);
}

export function splitSentences(text) {
  const out = [];
  for (const b of blocks(text)) {
    if (b.kind === "code") continue;
    out.push(...(b.kind === "bullet" ? [b.text] : sentencesOf(b.text)));
  }
  return out;
}

const VERBS = new Set(("add build create make fix refactor write implement update remove delete change set use move rename " +
  "test run deploy generate design migrate convert optimize improve review check find investigate debug document " +
  "explain summarize research draft replace ensure keep include support handle return show display render model " +
  "scaffold integrate wire hook split merge clean port upgrade install configure list analyze compare plan give put " +
  "send open launch ship rewrite translate polish tune profile benchmark cache validate parse extract load save store " +
  "fetch call expose bump pin lint format sort filter group map reduce train evaluate label tag style animate " +
  "draw sketch prototype mock stub monitor alert log trace audit secure harden encrypt verify reproduce triage " +
  "organize restructure simplify increase decrease limit cap throttle retry schedule automate script persist " +
  "export import upload download sync publish release package containerize dockerize provision teach learn cover " +
  "read go start stop try get let replicate spawn swap fetch print return respond allow block add").split(" "));
const FUNCTION_WORDS = new Set("the a an it this that these those there it's its we our my your their some any all each every then also so and but or when if while once after before because since what why how where who which is are can does do".split(" "));

const NEG_RE = /^(?:please\s+)?(?:don't|do not|dont|never|no need to|avoid|no(?=\s+[a-z])(?!\s+(?:one|matter|longer)\b)|stop(?=\s+\w+ing\b))\b/i;
const ONLY_RE = /^(?:please\s+)?only\b/i;

function stripLead(s) {
  let t = s.trim(), prev;
  do {
    prev = t;
    t = t.replace(/^(?:please|pls|kindly|so|and|also|now then|then|now|oh,? and|by the way|next thing|plus)[,\s]+/i, "");
  } while (t !== prev);
  return t;
}

export function classify(sentence) {
  const s = stripLead(sentence);
  if (NEG_RE.test(s)) return { kind: "fence", text: s };
  if (ONLY_RE.test(s)) return { kind: "only", text: s };
  let m;
  if ((m = s.match(/^(?:can|could|would|will)\s+you\s+(?:please\s+)?(.+?)\?$/i))) return { kind: "task", text: m[1] };
  if ((m = s.match(/^(?:i\s+(?:need|want|would like|'d like)|i'd\s+like)\s+(?:you\s+)?to\s+(.+)$/i))) return { kind: "task", text: m[1] };
  if ((m = s.match(/^i\s+(?:need|want)\s+(.+)$/i))) return { kind: "want", text: m[1] };
  if ((m = s.match(/^(?:let's|lets|we\s+(?:need|have)\s+to|we\s+should)\s+(.+)$/i))) return { kind: "task", text: m[1] };
  if (/\?$/.test(s)) return { kind: "question", text: s };
  const first = (s.match(/^[A-Za-z']+/) || [""])[0].toLowerCase();
  if (VERBS.has(first)) return { kind: "task", text: s };
  if (/^(?:it|this|that|the|our|my|we|there|currently|right now)\b/i.test(s) && /\b(?:is|are|was|keeps?|doesn't|does not|fails?|broke|crash|slow)/i.test(s))
    return { kind: "problem", text: s };
  return { kind: "context", text: s };
}

function lowerFirst(s) {
  const w = (s.match(/^[A-Za-z']+/) || [""])[0];
  if (!w || w === "I" || /^[A-Z]{2,}/.test(w) || /[A-Z]/.test(w.slice(1))) return s;
  const lw = w.toLowerCase();
  return VERBS.has(lw) || FUNCTION_WORDS.has(lw) ? lw + s.slice(w.length) : s;
}
function upperFirst(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
// end a user sentence: keep its own ! or ?, drop a trailing colon, add a period when it has none
function closeSentence(s) {
  const t = s.replace(/[:;,]+$/, "");
  return /[.!?]["')\]]?$/.test(t) || /`$/.test(t) && /[.!?]`$/.test(t) ? t : t + ".";
}
function stripEnd(s) { return s.replace(/[.!?:;,]+$/, ""); }

export function taskType(text) {
  const t = String(text);
  const game = (t.match(/\b(game|gameplay|roblox|unity|unreal|ue5|godot|obby|sprite|npc|multiplayer|pong|platformer|shooter|playtest|boss|enemies)\b/gi) || []).length;
  if (/\b(roblox|unreal|ue5|godot|obby)\b/i.test(t) || game >= 2 || /\bgame\b/i.test(t)) return "game";
  if (/\b(investigate|why is|why does|why did|root cause|figure out why|diagnose|look into|find out)\b/i.test(t)) return "investigation";
  if (/\b(write|draft|summari[sz]e|rewrite)\b[^.]*\b(update|email|post|article|blog|essay|summary|doc|memo|report|announcement|words?)\b/i.test(t) || /\b\d+-word\b/i.test(t)) return "writing";
  if (/\b(page|frontend|react|vue|svelte|css|html|tailwind|button|navbar|landing|ui|component|dark mode|website|web ?app)\b/i.test(t)) return "web";
  if (/\b(code|function|class|refactor|fix|bug|endpoint|api|script|module|tests?|migrat|deploy|implement|schema|repo|readme|\w+\.(?:js|ts|py|go|rs|java|json|ya?ml|md))\b/i.test(t)) return "code";
  return "general";
}
export const detectDomain = taskType;
const CODEY = new Set(["code", "web", "game"]);

const DEPT_MAP = [
  ["testing", /\b(tests?|spec|regression|qa)\b/i], ["models", /\b(model|mesh|blender|asset|character|texture|3d|room|table)\b/i],
  ["visuals", /\b(light|lighting|color|visual|vfx|shader|art|animation|look|hud)\b/i], ["frontend", /\b(ui|css|page|button|layout|style|component|toggle|dark mode)\b/i],
  ["infra", /\b(deploy|ci|pipeline|docker|aws|cdk|infra|latency|p99|server)\b/i], ["backend", /\b(api|endpoint|db|database|auth|query|cache|schema|localstorage|persist)\b/i],
  ["writing", /\b(write|readme|docs?|update|summary|email|post)\b/i], ["research", /\b(investigate|research|compare|find|look into|benchmark)\b/i],
];
function deptFor(type, text) {
  for (const [name, re] of DEPT_MAP) if (re.test(text)) return name;
  return type === "game" ? "functionality" : "build";
}

// facts every rewrite must keep; linear-time token scan
export function extractFacts(text) {
  const facts = new Set();
  const s = String(text);
  for (const m of s.matchAll(/`[^`\n]+`|"[^"\n]+"/g)) facts.add(m[0]);
  for (const raw of s.split(/\s+/)) {
    const tok = raw.replace(/^[("'`[]+/, "").replace(/[)"'`\],;:!?.]+$/, "");
    if (!tok) continue;
    if (/^https?:\/\//.test(tok)) { facts.add(tok); continue; }
    if (/\//.test(tok) && /^[\w.~-]*\/[\w./~-]*[\w]$/.test(tok) && tok.length > 2) { facts.add(tok); continue; }
    if (/^[\w-]+\.(?:js|mjs|cjs|ts|tsx|jsx|py|rs|go|java|kt|rb|json|ya?ml|toml|md|css|html|sql|sh|tf|lock)$/i.test(tok)) { facts.add(tok); continue; }
  }
  for (const m of s.matchAll(/(?<![\w.])\d+(?:\.\d+)?(?:%|ms|s|px|em|rem|kb|mb|gb|tb|fps|tps|rps|x|k|m)?(?![\w])/gi)) {
    const before = s.slice(Math.max(0, m.index - 1), m.index);
    const after = s.slice(m.index + m[0].length, m.index + m[0].length + 1);
    if ((/^|\n/.test(before) || before === "") && /[.)]/.test(after) && /(?:^|\n)\s*$/.test(s.slice(0, m.index))) continue; // list marker
    facts.add(m[0]);
  }
  return [...facts];
}

// ---------- phrase banks (sourced lines adapted from the Dec 2026 streams; see references/phrasebook.md) ----------
const CURSE = { pg: { out: "fudge", adj: "freaking" }, bleep: { out: "[ __ ]", adj: "[ __ ]" }, raw: { out: "shit", adj: "fucking" } };

const BANK = {
  opener: {
    lockin: ["Okay.", "Okay, listen.", "Okay. Simple concept, right?", "Okay. I want you to really hardcore lock in on this."],
    cook: ["Okay. Okay.", "Big mode. Okay. Okay.", "It's time for us to cook.", "Okay okay okay.", "Okay, listen.", "Okay. Now listen."],
    zerg: ["Okay. Me and you here, this is the board of directors table, okay?", "Okay, listen. We're a studio now, multiple departments.",
           "Okay okay okay. You are the orchestrator, you're the main base.", "Okay. I'm about to yap for a while. You need to listen."],
    rage: ["Okay. Listen to me.", "Okay, buddy. Listen.", "Okay. I need you to absolutely lock in.", "Okay. Now I need you to really listen to what I say."],
  },
  first: ["I want you to", "So, I want you to", "Okay, I want you to", "Now, I want you to"],
  next: ["Also, I want you to", "And then I want you to", "Now then, I want you to", "Oh, and I want you to", "And I want you to", "Next thing, I want you to"],
  stammer: ["I I want you to", "And and I want you to", "Also, I want you to, uh,"],
  holdup: ["Hold up. I think also, I want you to", "Wait. Also, I want you to"],
  wantFirst: ["I want", "What I want is", "Now, I want"],
  wantNext: ["Also, I want", "And I want", "And then what I want is"],
  question: ["Lock in and give me a real answer:", "Okay, real question:", "Tell me straight:"],
  problem: ["So here's the problem.", "I have a big problem.", "Listen, here's what's going on."],
  reason: ["For more context,", "And the reason is,"],
  context: [""],
  filler: ["Um,", "Uh,", "Um, uh,"],
  tag: [" Right?", " You know what I mean?"],
  fenceTail: { 2: ["We're not doing that.", "Not doing that, okay?"], 3: ["We're not doing that. We are not doing that.", "No. We are NOT doing that. Not doing that."] },
  onlyTail: ["Only that, okay?", "That's it.", "Just that."],
  simple: ["Don't overcook it.", "Don't overcook it. Make it kind of simple.", "We keep it small initially. Don't overcook.", "Don't overcook. It's the bones, man."],
  git: ["Also, do the git thing first. Get what we have right now, because it might be bad and we might have to go back.",
        "And get this first, the git thing, so if it's bad we can revert.", "Do the git thing before you start. I don't know what it is, but just do that."],
  verify: {
    game: ["Then launch a playtest so I can play it.", "And spawn me in so I can play it and get a feel for it.", "Then give me an instance of the game so I can play it."],
    web: ["Then spin it up so I can click around and see it.", "And open it up for me so I can see it with my own eyes."],
    code: ["Then run the tests so I can see they pass.", "And run it, show proof, don't just tell me.", "Then run the tests. Show proof."],
    writing: ["Then show it to me so I can judge it.", "And when you're done, show me so I can read it and judge it."],
    investigation: ["And give me just a flat out answer.", "Find as much information as you can and come back with a real answer."],
    general: ["And when you're done, show me so I can judge it.", "Then show me what you got."],
  },
  swarm: {
    cook: (n, C) => [`And swarm all that, up to ${n}.`, `Swarm it, up to ${n}, only on the parts that don't step on each other.`,
                     `And swarm the ${C.out} out of it, up to ${n}. The parts that don't step on each other.`, `Have an agent do each part. Up to ${n}. Swarm it.`],
    zerg: (n) => [`Now zerg it. Zerging is swarming times ten. As many agents as you can, up to ${n}. If you think you can handle more, then slam it, but not more than ${n}.`,
                  `Zerg it. Swarm it times ten. Use as many agents as you can, up to ${n}, not more than that because my computer cannot handle it.`,
                  `And zerg all that, swarm all that. Up to ${n}. Only split the stuff that doesn't step on each other.`],
    rage: (n, C) => [`Swarm the ${C.out} out of this. Up to ${n}.`, `SWARM IT. Swarm all that. Up to ${n}.`, `Put as many agents as you can on it, up to ${n}. Swarm it.`],
  },
  research: (n) => [`Send researchers in. Swarm it, up to ${n}.`],
  budget: ["I have the money for the tokens.", "I bought a lot of tokens. I bought a lot of credits.", "Don't worry about the tokens."],
  insist: ["I don't want some work around. It has to just work.", "I know for a fact that you can do this.", "Like, it has to just work. Get it done."],
  threat: ["You're almost about to get fired, so be careful.", "Every single guy that works on this is getting fired unless you impress me."],
  loop: ["And hill climb loop it, self audit with a new agent over and over, until you can't tell the difference from the reference.",
         "Gauntlet loop it until a new agent says it looks like the reference."],
  checkpoint: ["Give me a checkpoint with a screenshot of your progress.", "Give me little updates, screenshots, so I know where my tokens are going."],
  checkpointText: ["Give me a checkpoint update on your progress.", "Give me little updates so I know where my tokens are going."], // nothing to screenshot
  closer: {
    lockin: ["Lock in.", "Go.", "And make no mistakes.", "Start with this and we'll check back in later."],
    cook: ["And make no mistakes.", "Bang. Finished.", "Send it.", "Lock in.", "Get cooking on that.", "Just cook with this."],
    zerg: ["Now then, work on this and zerg it. Go.", "Z it, swarm it, cook it, and then I'll give you feedback.", "Get cooking, and I'll see you at your next checkpoint.", "Send it."],
    rage: ["Impress me.", "Send it.", "Go.", "Get everybody back to work."],
  },
};

// "yap": the long dictated prompts (Dec 9-17). Every line here is content-free or restates the user's own words, so a yap
// rewrite never adds a requirement. Sources: references/style-guide.md section 7.
const YAP = {
  opener: ["I'm about to yap for a while. You need to listen. I'm going to send you a bunch of stuff to do. You have to do all of it.",
           "Here's what we're gonna do. I'm going to walk you through a bunch of this stuff, so listen.",
           "Now I need you to lock in and to really listen to what I say. I'm about to yap."],
  premise: ["Okay, here's the premise. Okay, here's the premise."], // game and writing tasks
  between: ["Okay, so that's done. What else?", "Okay. What else? Oh yeah.", "Hold on. Hold on.", "What else do I want to say? Oh yeah.", "Okay. Okay."],
  aside: ["Chat, am I lagging? Okay, anyway.", "Sorry, I'm rambling.", "I've been yapping for a while. Whatever, you need to hear all of it.",
          "Hold on, I forgot what I was going to say. Okay. Yeah."],
  remember: ["Remember,", "And remember,", "Oh, and remember,"],
  tail: ["I yapped to you for a while. You heard all of it. Do all of that, nothing else.", "That's it. I'm done."],
};
// "jargon": how he used technical words. Graphics terms mostly came from chat, a pasted list or his "visual book", used as
// vibes with a "whatever" hedge; he asked what they meant and repeated them. Only the user's own terms are ever echoed.
const TECH_TERMS = ("PBR|physically based rendering|albedo|roughness|metallic|specular|normal maps?|bump maps?|height maps?|displacement|tessellation|" +
  "subsurface scattering|ambient occlusion|SSAO|global illumination|GI|Lumen|Nanite|ray[- ]trac(?:ing|ed)|path[- ]trac(?:ing|ed)|DLSS|DLAA|FSR|" +
  "screen[- ]space reflections?|SSR|reflection probes?|volumetric (?:fog|lighting|clouds)|god rays|bloom|chromatic aberration|film grain|vignette|" +
  "depth of field|motion blur|post[- ]processing|tone ?mapping|color grading|LUTs?|HDR|anti[- ]aliasing|TAA|z[- ]fighting|shaders?|" +
  "LODs?|HLOD|occlusion culling|frustum culling|draw calls?|instancing|polycount|low[- ]poly|high[- ]poly|topology|retopolog(?:y|ize)|UV unwrap(?:ping)?|" +
  "UVs|texel density|baking|normal baking|rig(?:ged|ging)?|armature|inverse kinematics|IK|skinning|blend ?shapes|motion matching|mocap|" +
  "ragdoll|physics|colliders?|hitbox(?:es)?|raycasts?|navmesh|pathfinding|procedural generation|perlin noise|voxels?|" +
  "Blueprints?|Niagara|MetaHuman|Sequencer|Quixel|Megascans|geometry nodes|spatial audio|3D audio|reverb|occlusion|sub[- ]bass|" +
  "netcode|replication|server[- ]authoritative|lag compensation|tick ?rate|latency|frame ?rate|FPS|memory leaks?|garbage collection|" +
  "race conditions?|deadlocks?|caching|indexes|indices|query plan|N\\+1|websockets?|OAuth|JWT|CORS|CI|CD|Docker|Kubernetes|migrations?").split("|");
const TECH_RE = new RegExp(`(?<![\\w-])(?:${TECH_TERMS.join("|")})(?![\\w-])`, "g");
const REAL_RE = /\b(?:realistic|realism|photo-?real\w*|real life|real-life|lifelike|AAA|next[- ]gen)\b/i;
const JARGON = {
  hedge: (t) => [`${upperFirst(t)}, whatever it's called. I don't even know what that is. Just do it.`, `${upperFirst(t)}. ${t}. You know what I mean, the real one.`,
                 `I don't know what ${t} is, but use it. Do that.`, `${upperFirst(t)}, whatever. You know the terms, I don't.`],
  stack: (ts) => [`${ts}, all that. Slam that in.`, `${ts}. All of that. I don't even know what I just said, but do all of it.`],
  real: ["Photorealistic. Photorealistic. Like real life. One to one, so you can't even tell the difference.",
         "Hyper realistic. Like real life. I want it to look like I'm right there."],
  noTerms: ["I'm not a coder. There's a word for this and I don't know it. You know the terms. Just do it right.",
            "There's got to be a word for this. You know the words, I don't. Use the right one."],
};

const RATES = { // filler, tag, stammer per sentence; fenceRepeat
  lockin: { filler: 0.03, tag: 0.05, stammer: 0, fence: 2 },
  cook: { filler: 0.16, tag: 0.28, stammer: 0.12, fence: 2 },
  zerg: { filler: 0.12, tag: 0.2, stammer: 0.08, fence: 2 },
  rage: { filler: 0.08, tag: 0.12, stammer: 0.05, fence: 3 },
};

export function normAgents(v, level) {
  if (v === undefined || v === null || v === "") return level === "zerg" || level === "rage" ? 20 : 4;
  const n = typeof v === "number" ? v : /^\d+$/.test(String(v).trim()) ? Number(v) : NaN;
  if (!Number.isInteger(n) || n < 1 || n > MAX_AGENTS) throw new Error(`agents must be an integer from 1 to ${MAX_AGENTS}`);
  return n;
}
const agentsText = (n) => `${n} ${n === 1 ? "agent" : "agents"}`;

// ---------- rewrite: normal -> xQc ----------
export function rewrite(prompt, opts = {}) {
  const text = String(prompt ?? "").trim();
  if (!/[\p{L}\p{N}]/u.test(text)) throw new Error("prompt has no content");
  const level = LEVELS.includes(opts.level) ? opts.level : "cook";
  const censor = CENSOR.includes(opts.censor) ? opts.censor : "pg";
  const nAgents = normAgents(opts.agents, level);
  const N = agentsText(nAgents);
  const R = rng(opts.seed !== undefined ? hash(String(opts.seed)) : hash(text + level));
  const C = CURSE[censor];
  const yap = !!opts.yap, jargon = !!opts.jargon;
  const P = yap ? { ...RATES[level], filler: Math.max(RATES[level].filler, 0.25), tag: Math.max(RATES[level].tag, 0.45), stammer: Math.max(RATES[level].stammer, 0.12), fence: 3 } : RATES[level];
  const type = taskType(text);
  const hasRef = /\b(reference|photos?|screenshots?|mock-?up|figma|design|looks? like|match)\b/i.test(text);
  const wantsPolish = /\b(polish|beautiful|stunning|detailed|photoreal|production[- ]ready)\b/i.test(text);

  const segs = []; // {t, user?} ; template text only ever comes from the banks
  const say = (t) => segs.push(t);
  const fences = [];
  const deptTags = [];
  let taskIdx = 0, lastLen = 0, lastDept = null, fenceCount = 0, questions = 0, sentIdx = 0, asides = 0, lastAside = -1, firstTask = null, hedged = false;
  const terms = []; // the user's own technical terms, in order, as they wrote them
  // Terms from "don't / never / only" sentences are never echoed: "PBR, rig, all that. Slam that in." after
  // "Don't touch the lighting rig" would contradict the user, the way his own contradictions were built literally.
  if (jargon) for (const sent of splitSentences(text.replace(/```[\s\S]*?```/g, " ")))
    if (!NEG_RE.test(sent.trim()) && !/^(?:only|just|leave|keep)\b/i.test(sent.trim()))
      for (const m of sent.matchAll(TECH_RE)) if (!terms.some((t) => t.toLowerCase() === m[0].toLowerCase())) terms.push(m[0]);
  const pre = () => (R.chance(P.filler) ? R.pick(BANK.filler) + " " : "");
  const tag = () => (R.chance(P.tag) ? R.pick(BANK.tag) : "");
  const join = (lead, body) => (lead ? `${lead} ${lowerFirst(body)}` : body);
  // template leads are ours, so their first word can always be lowercased after a filler
  const withFiller = (lead) => { if (!lead) return lead; const f = pre(); return f ? f + (/^I\b/.test(lead) ? lead : lead.charAt(0).toLowerCase() + lead.slice(1)) : lead; };

  { const o = R.pick(BANK.opener[level]); say(o);
    if (yap) say(/premise|yap/i.test(o) ? "" : (type === "game" || type === "writing") && R.chance(0.5) ? R.pick(YAP.premise) : R.pick(YAP.opener)); }

  const allBlocks = blocks(text);
  allBlocks.forEach((b, bi) => {
    if (b.kind === "code") { say("\u0001" + b.text + "\u0002"); return; }
    const sents = b.kind === "bullet" ? [b.text] : sentencesOf(b.text);
    const beforeCode = allBlocks[bi + 1]?.kind === "code";
    sents.forEach((sent, si) => {
      const it = classify(sent);
      const close = beforeCode && si === sents.length - 1 && /:$/.test(sent) ? (x) => x : closeSentence;
      const body = it.text;
      const words = body.split(/\s+/).length;
      switch (it.kind) {
        case "task": case "want": {
          if (yap && taskIdx > 0 && lastAside !== segs.length && R.chance(0.45)) say(R.pick(YAP.between));
          if (taskIdx === 0) firstTask = body;
          if (yap && taskIdx === 2 && firstTask && R.chance(0.6)) say(`Like I said, I want you to ${lowerFirst(closeSentence(firstTask))}`);
          let lead;
          if (it.kind === "want") lead = taskIdx === 0 ? R.pick(BANK.wantFirst) : R.pick(BANK.wantNext);
          else if (taskIdx === 0) lead = R.pick(BANK.first);
          else if (level !== "lockin" && lastLen > 18 && R.chance(0.5)) lead = R.pick(BANK.holdup);
          else if (R.chance(P.stammer)) lead = R.pick(BANK.stammer);
          else lead = R.pick(BANK.next);
          { const line = join(withFiller(lead), close(body)); say(line + (/:$/.test(line) ? "" : tag())); }
          if (level === "zerg") {
            const d = deptFor(type, body);
            if (d !== lastDept && deptTags.length < 3) { say(`That one's for the ${d} guys.`); deptTags.push(d); lastDept = d; }
          }
          taskIdx++;
          break;
        }
        case "fence": case "only": {
          fences.push(stripEnd(body));
          say(upperFirst(close(body)));
          fenceCount++;
          if (fenceCount === 1 && level !== "lockin") say(it.kind === "only" ? R.pick(BANK.onlyTail) : R.pick(BANK.fenceTail[P.fence]));
          break;
        }
        case "question":
          questions++;
          say(join(questions === 1 ? R.pick(BANK.question) : "", body));
          break;
        case "problem":
          say(`${R.pick(BANK.problem)} ${upperFirst(close(body))}`);
          break;
        default: {
          const isReason = /\b(because|since|so that|the reason)\b/i.test(body);
          const lead = isReason ? R.pick(BANK.reason) : segs.length <= 1 ? "" : R.pick(BANK.context);
          { const line = join(withFiller(lead), close(body)); say(line + (/:$/.test(line) ? "" : tag())); }
        }
      }
      if (jargon && !hedged) { const t = terms.find((x) => sent.includes(x)); if (t) { say(R.pick(JARGON.hedge(t))); hedged = true; } }
      sentIdx++;
      if (yap && asides < 1 + (sentIdx > 6 ? 1 : 0) && sentIdx >= 2 && R.chance(0.5)) { say(R.pick(YAP.aside)); asides++; lastAside = segs.length; }
      lastLen = words;
    });
  });

  const doWork = taskIdx > 0;
  if (yap && !asides) say(R.pick(YAP.aside)); // every yap rambles at least once
  if (jargon) {
    if (terms.length >= 2) say(R.pick(JARGON.stack(upperFirst(terms.slice(0, 5).join(", ")))));
    if (REAL_RE.test(text)) say(R.pick(JARGON.real));
    else if (!terms.length && doWork) say(R.pick(JARGON.noTerms));
  }
  // A tiny ask ("test", "fix a.js") at the default level gets no swarm or git scaffolding unless a cap was asked for;
  // zerg and rage keep it, since picking them asks for the chaos.
  const lean = level === "cook" && opts.agents === undefined && text.split(/\s+/).length <= 3;
  if (doWork && !wantsPolish && !fences.length) say(R.pick(BANK.simple));
  else if (doWork && !wantsPolish && level !== "lockin" && R.chance(0.4)) say(R.pick(BANK.simple));
  if (doWork && !lean && CODEY.has(type) && level !== "lockin" && R.chance(0.75)) say(R.pick(BANK.git));

  if (doWork && !lean && level !== "lockin" && !(type === "writing" && level === "cook")) {
    if (type === "investigation" && level === "zerg") say(R.pick(BANK.research(N)));
    else say(R.pick(BANK.swarm[level](N, C)));
  }
  if (level === "zerg" && doWork) {
    if (hasRef) say(R.pick(BANK.loop));
    if (type !== "writing") say(R.pick(type === "web" || type === "game" ? BANK.checkpoint : BANK.checkpointText));
  }
  if ((level === "zerg" || level === "rage") && doWork && R.chance(0.5)) say(R.pick(BANK.budget));
  if (level === "rage" && doWork) {
    say(CODEY.has(type) || type === "investigation" ? R.pick(BANK.insist) : R.pick([...BANK.insist, ...BANK.threat]));
  }

  if (doWork || questions) say(R.pick(BANK.verify[doWork ? type : "investigation"]));
  say(R.pick(BANK.closer[level]));
  if (yap && (fences.length || firstTask)) {
    const low = (x) => lowerFirst(x).replace(/^(?:Don't|Do not|Never|No|Only|Avoid|Keep|Leave|Just)\b/, (w) => w.toLowerCase());
    const again = fences.length ? low(closeSentence(fences[0])) : `I want you to ${low(closeSentence(firstTask))}`;
    say(`${R.pick(YAP.remember)} ${again}`);
    say(level === "lockin" || !doWork ? "That's it. I'm done." : R.pick([...YAP.tail, "And swarm it."]));
  }

  let result = segs.filter(Boolean).join(" ").replace(/ ?\u0001/g, "\n").replace(/\u0002 ?/g, "\n").trim();
  if (opts.both) result += "\n\n" + translatorBlock(text, { agents: nAgents, type });
  return result;
}

const DONE = {
  game: "a playable build is launched for a playtest",
  web: "the app runs locally with the change visible",
  code: "the change is made and tests/checks were run, with the output shown",
  writing: "the finished text is shown for review",
  investigation: "findings are reported with evidence and a clear answer",
  general: "the result is shown",
};
export function translatorBlock(text, { agents, type }) {
  const tasks = [], fences = [], ctx = [], qs = [];
  for (const s of splitSentences(text)) {
    const c = classify(s);
    if (c.kind === "task" || c.kind === "want") tasks.push(upperFirst(closeSentence(c.text)));
    else if (c.kind === "fence" || c.kind === "only") fences.push(upperFirst(closeSentence(c.text)));
    else if (c.kind === "question") qs.push(upperFirst(c.text));
    else ctx.push(upperFirst(closeSentence(c.text)));
  }
  const lines = ["--- translator: what the agent should actually do ---"];
  if (ctx.length) lines.push("Context: " + ctx.join(" "));
  if (tasks.length) { lines.push("Tasks:"); tasks.forEach((t, i) => lines.push(`  ${i + 1}. ${t}`)); }
  if (qs.length) { lines.push("Questions to answer:"); qs.forEach((q) => lines.push(`  - ${q}`)); }
  if (fences.length) { lines.push("Hard constraints:"); fences.forEach((f) => lines.push(`  - ${f}`)); }
  if (/```|~~~/.test(text)) lines.push("Code: use the code block above exactly as given.");
  lines.push(`Parallelism: independent subtasks may run in parallel subagents (max ${agents}); keep dependent work serial.`);
  lines.push("Scope: smallest working version first; nothing that was not asked for.");
  if (CODEY.has(type)) lines.push("Safety: commit a checkpoint before risky changes so they can be reverted.");
  lines.push(`Done when: ${DONE[type]}.`);
  return lines.join("\n");
}

// ---------- reverse: xQc-speak -> clean prompt ----------
const SLANG = [
  [/\bzerg(?:ing|ed)?\b|\bswarming times (?:ten|10)\b/i, "Use many parallel subagents for independent subtasks (heavier than 'swarm'); respect any agent cap stated."],
  [/\b(?:mega |super |ultra |mass |hyper)?swarm(?:ed|ing)?\b|\bsub-?agents out the wazoo\b/i, "Split independent subtasks across parallel subagents; keep dependent work serial."],
  [/\bovercook(?:ed|ing)?\b/i, "Keep scope minimal; no unrequested features or polish."],
  [/\b(?:mega |hyper|ultra )?cook(?:ing)?\b|\bcook mode\b/i, "Work autonomously through the task without stopping to ask unless blocked."],
  [/\block(?: it)? in\b/i, "Focus only on the named target; do not drift into other work."],
  [/\bmake no mistakes\b|\bdon'?t make any mistakes\b/i, "Verify the result (run tests/checks) before reporting done."],
  [/\bthe git thing\b|\bkeep git+ing\b/i, "Commit a checkpoint before risky changes so they can be reverted."],
  [/\b(?:gauntlet|hill ?climb) loop\b|\bself[- ]?audit\b/i, "Iterate against the reference; a fresh reviewer compares, stop when it finds no meaningful difference."],
  [/\b(?:photo-?real\w*|hyper ?real\w*|like real life|one to one|can'?t (?:even )?tell the difference|like i'?m right there)\b/i, "Visual target: as close to real life or the reference as possible; keep iterating while differences are easy to spot."],
  [/\bhallucinate\b|\bgo wild\b|\bimpress me\b/i, "Creative license: propose and prototype new ideas, clearly labeled as unrequested."],
  [/\bthe bones\b|\bkeep it small\b/i, "Build the functional core first; polish later."],
  [/\bshowroom\b|\bshow proof\b|\bscreenshots?\b|\bcheckpoint\b/i, "Report progress with visible proof (screenshots, output) at checkpoints."],
  [/\blaunch (?:a |the )?(?:playtest|play ?test|game|build)\b|\bspawn me in\b|\bso i can (?:play|see|try|click)\b/i, "Finish with a runnable build the user can try."],
  [/\btell the other guys\b|\bthe other chats\b/i, "Propagate this instruction to all other active agents/sessions."],
  [/\borchestrator\b|\bmain base\b|\bhive ?mind\b|\bboard of directors\b|\bdepartments?\b|\bthe \w+ guys\b/i, "Act as a single coordinator: break work down, route it to workers, report in one place."],
  [/\byou'?re fired\b|\bon the bench\b/i, "Discard the rejected output and redo it (do not delete unrelated work)."],
];
// whole-clause hype: dropped. Phrases, not single words, so "the tokens file" or "the ok button" survive.
const HYPE = [
  /\b(?:don'?t worry about|forget about|not pinching(?: for)? pennies on|burn(?:ing)?|out of|loaded|money for|bought a lot of|stop pocket watching) (?:the |my )?(?:tokens|credits)\b/i,
  /\bmelt (?:some )?cpus\b/i, /\b(?:you'?re|about to get|getting|everybody'?s|will be) fired\b/i, /\blast warning\b/i,
  /^(?:just )?(?:mega |super |ultra |hyper)?(?:swarm|zerg|cook|lock in|send it|go|bang|bam|impress me|full send)\b/i,
  /\bswarm (?:it|this|that|all|the|him|everything)\b/i, /\bzerg (?:it|this|that|all|every)\b/i, /\bmake no mistakes\b/i, /\bdon'?t make any mistakes\b/i,
  /\bsub-?agents out the wazoo\b/i, /\beverybody'?s in line\b/i,
  /\bhere(?:'s| is) the premise\b/i, /\bhere(?:'s| is) what (?:we'?re|we are) (?:gonna|going to) do\b/i, /^h[ae]c?kler alert[.!]*$/i,
  /^whatever[.!]*$/i, /^i don'?t[.!]*$/i, /^oh yeah[.!]*$/i, /^all (?:of )?that[.!]*$/i, /^(?:hyper ?realistic|photo-?realistic|like real life|real life)[.!]*$/i,
  /\blike i'?m right there\b/i, /\bone to one\b.*\btell the difference\b/i, /\bif it'?s bad we can revert\b/i, /\bzerging is swarming times (?:ten|10)\b/i, /\bwalk you through\b/i, /\bsend you a bunch of stuff\b/i, /\bthat'?s done\b/i,
  /^what else\b/i, /^(?:hold on|hold it)[.!]*$/i, /\bam i lagging\b/i, /\bi'?m rambling\b/i, /\b(?:i'?ve been )?yapp(?:ing|ed)\b/i, /\bforgot what i was\b/i,
  /\bfigure out what i want\b/i, /^you heard all of it[.!]*$/i, /^do all of that(?:,? nothing else)?[.!]*$/i, /^nothing else[.!]*$/i, /^(?:that'?s it[.!]* )?i'?m done[.!]*$/i, /^that'?s it[.!]*$/i, /^(?:okay|yeah|anyway)[.!]*$/i, /\bwhatever it'?s called\b/i, /\bi don'?t (?:even )?know what (?:i just said|that is)\b/i,
  /\byou know the (?:terms|words)\b/i, /\bi'?m not a coder\b/i, /\bthere'?s (?:got to be )?a word for this\b/i, /\bslam that in\b/i, /\bthe real one\b/i, /\buse the right one\b/i,
  /^(?:just )?do (?:it|that)(?: right)?[.!]*$/i, /^but just do (?:that|it)[.!]*$/i, /\bme and you here\b/i, /\byou need to hear all of it\b/i,
  /^(?:really |hardcore |absolutely )*lock in(?: on this)?[.!]*$/i, /^z it[.!]*$/i, /^to me[.!]*$/i, /^one to one[.!]*$/i, /^(?:so )?you can'?t even tell the difference[.!]*$/i, /^(?:so )?be careful[.!]*$/i, /^i don'?t (?:even )?know what .{1,40} is(?:, but use it)?[.!]*$/i, /^but (?:use it|do all of it)[.!]*$/i,
  /^(?:and )?when you'?re done[.!]*$/i, /\bwhich is never\b/i, /\bi'?m about to yap\b/i, /\byou (?:need|have) to (?:listen|do all of it)\b/i,
  /\b(?:board of directors|we'?re a studio|you are the orchestrator|you'?re the main base|multiple departments)\b/i,
  /\bit'?s time (?:for us )?to cook\b/i, /\bbig mode\b/i, /\bsimple concept\b/i, /\breally listen to what i say\b/i, /\blisten to me\b/i,
  /\bwe'?re not doing that\b|\bnot doing that\b|\bonly that\b|^that'?s it[.!]*$|^just that[.!]*$/i, /^work on this[.!]*$/i, /^you know what i mean\??$/i, /\bdon'?t overcook\b|\bovercook\b|\bkeep it small initially\b|\bit'?s the bones\b|\bmake it kind of simple\b/i,
  /\bthe git thing\b|\bget this first\b|\bwe might have to go back\b|\bso if it'?s bad\b/i,
  /\bthat one'?s for the \w+ guys\b/i, /\bgive me (?:a checkpoint|little updates)\b|\bwhere my tokens are going\b/i,
  /\b(?:hill climb|gauntlet) loop\b|\bself[- ]?audit\b/i, /\bif you think you can handle\b|\bslam it\b|\bnot more than (?:that|\d+)\b/i,
  /\bso i can (?:play|judge|see|read|click)\b|\bspawn me in\b|\blaunch a playtest\b|\bshow proof\b|\bflat out answer\b|\breal answer\b|\bshow me what you got\b|\bspin it up\b|\bopen it up for me\b/i,
  /\bget cooking\b|\bnext checkpoint\b|\bget everybody back to work\b|\bcheck back in later\b|\bi know for a fact\b|\bsome work around\b|\bit has to just work\b|\bget it done\b|\bi'?ll give you feedback\b|\bsend researchers in\b/i,
  /\bhave an agent do each part\b|\bas many agents as you can\b|\bput as many agents\b|\bthe parts that don'?t step on each other\b|\bsplit the stuff\b/i,
];
const LEAD_STRIP = /^(?:(?:um+|uh+|erm|okay|ok|alright|yeah|yo|so|and|also|now then|then|now|oh,? and|oh|by the way|next thing|wait|hold up|hold on|like i said|remember|like|buddy|bro|brother|h[ae]c?kler alert|(?:a |the )?h[ae]c?kler (?:in (?:my )?chat )?(?:says?|said)(?: to)?|chat (?:says?|said)(?: to)?|chat|listen|anyway)[,.!:]?\s+)+/i;
// "scratch that" and friends: he changes his mind out loud, and the agent should follow the latest version (Dec 9-17).
const RETRACT = /\b(?:scratch that|forget (?:what i just said|what i said(?: earlier)?|about (?:that|it)|that)|nope|actually,? no|no,? no,? no(?:,? no)*|remove what i said(?: at the end)?)\b[.,!]*/i;
const ASK_STRIP = /^(?:(?:i i|and and|so,?|now,?|okay,?|also,?|and then|oh,? and|next thing,?|hold up\.? i think also,?)\s*)*(?:i want you to|i need you to|i want|what i want is|and then what i want is)(?:,?\s+(?:uh|um),?)?\s+/i;
const TAGS = /(?:,\s*|\s+)(?:right\?|you know what i mean\??|if you know what i mean\.?|you understand\??|understood\??|okay\?)/gi;
const CAP_RE = /\b(?:(?:up to|max(?:imum)?|not more than|cap(?:ped)? at|all the way to|at most)\s+(\d+)\s+(?:sub-?)?agents?|(\d+)\s+(?:sub-?)?agents?\s+(?:max|tops|at most|cap))\b/gi;

export function unxqc(input) {
  const raw = String(input ?? "").trim();
  if (!/[\p{L}\p{N}]/u.test(raw)) throw new Error("text has no content");
  const rules = [];
  for (const [re, rule] of SLANG) if (re.test(raw) && !rules.includes(rule)) rules.push(rule);
  const caps = [...new Set([...raw.matchAll(CAP_RE)].map((m) => `max ${m[1] || m[2]} agents`))];
  const seen = new Set();
  const tasks = [], fences = [], ctx = [], qs = [], code = [];
  let last = null, lastKey = null; // the list the previous item went into, so "scratch that" can take it back
  for (const b of blocks(raw)) {
    if (b.kind === "code") { code.push(b.text); continue; }
    for (let s of b.kind === "bullet" ? [b.text] : sentencesOf(b.text)) {
      // lowercase shouted runs of 3+ words
      s = s.replace(/\b(?:[A-Z][A-Z']+\b[\s,]*){3,}/g, (m) => m.toLowerCase());
      s = s.replace(TAGS, "").replace(CAP_RE, "").trim();
      const marks = [...s.matchAll(new RegExp(RETRACT.source, "gi"))];
      if (marks.length) {
        const m = marks[marks.length - 1], before = s.slice(0, marks[0].index), after = s.slice(m.index + m[0].length).trim();
        // "Nope, scratch that, X" at the start takes back the previous item; "rats nope scratch that cockroaches" keeps "cockroaches"
        if (!/[\p{L}\p{N}]{2}/u.test(before.replace(LEAD_STRIP, "")) && last && last.length) { last.pop(); seen.delete(lastKey); last = null; }
        if (!/[\p{L}\p{N}]{2}/u.test(after.replace(LEAD_STRIP, ""))) continue;
        s = after.replace(/^[,.;:\s]+/, "");
      }
      s = s.replace(/^(\w+),? \1\b/i, "$1").replace(LEAD_STRIP, "").replace(ASK_STRIP, "");
      const clauses = s.split(/,\s+|;\s+|\s+and\s+(?=(?:make no|don'?t make|swarm|zerg|lock in|cook|send it|go\b|impress|i'?ll see you))/i).filter((c) => !HYPE.some((re) => re.test(c.trim()))).map((c) => c.replace(LEAD_STRIP, "").trim()).filter((c) => c && !HYPE.some((re) => re.test(c)));
      if (clauses.length > 1 && clauses.every((c) => new RegExp(`^(?:${TECH_TERMS.join("|")})[.!]*$`, "i").test(c))) continue;
      s = clauses.join(", ").replace(/^(?:a|an)\s*$/i, "").replace(/[\s,]+([.!?])$/, "$1").trim();
      s = s.replace(LEAD_STRIP, "").replace(ASK_STRIP, "").replace(/^(?:lock in and give me a real answer|(?:okay, )?real question|tell me straight|for more context|(?:and )?the reason is|(?:so )?here'?s the problem|i have a big problem|(?:listen, )?here'?s what'?s going on)[:,.]?\s*/i, "");
      if (!/[\p{L}\p{N}]/u.test(s)) continue;
      const words = s.split(/\s+/);
      if (words.length < 2 && !VERBS.has(words[0].toLowerCase().replace(/\W/g, ""))) continue;
      const key = s.toLowerCase().replace(/[^a-z0-9 ]/g, "");
      if (seen.has(key)) continue;
      seen.add(key);
      lastKey = key;
      const c = classify(s);
      const body = upperFirst(c.text);
      if (c.kind === "fence" || c.kind === "only" || (c.kind === "context" && /\bonly\b|\bfor now\b/i.test(body))) (last = fences).push(closeSentence(body));
      else if (c.kind === "task" || c.kind === "want") (last = tasks).push(closeSentence(body));
      else if (c.kind === "question") (last = qs).push(body);
      else (last = ctx).push(closeSentence(body));
    }
  }
  const lines = [];
  if (ctx.length) lines.push("Context: " + ctx.join(" "));
  if (tasks.length) { lines.push("Tasks:"); tasks.forEach((t, i) => lines.push(`${i + 1}. ${t}`)); }
  if (qs.length) { lines.push("Questions:"); qs.forEach((q) => lines.push(`- ${q}`)); }
  if (code.length) lines.push(...code);
  if (fences.length) { lines.push("Constraints:"); fences.forEach((f) => lines.push(`- ${f}`)); }
  if (caps.length) lines.push("Limits: " + caps.join("; ") + ".");
  if (rules.length) { lines.push("Working rules (decoded from slang):"); rules.forEach((r) => lines.push(`- ${r}`)); }
  if (!tasks.length && !qs.length && !ctx.length) lines.unshift("Tasks: (none found: the text was only hype or slang)");
  return lines.join("\n");
}

// ---------- CLI ----------
const HELP = `xqc-mode ${VERSION}: prompt like xQc

Usage: xqc [options] [prompt...]      (reads stdin when no prompt is given)
       xqc mcp                        start the MCP server on stdio (npx -y xqc-mode mcp)

  -l, --level <lvl>   lockin | cook (default) | zerg | rage
  -a, --agents <n>    agent cap to state, 1-${MAX_AGENTS} (default 4; zerg and rage 20)
  -s, --seed <x>      change the phrasing (same input + seed = same output)
      --censor <c>    pg (default) | bleep ("[ __ ]", like the captions) | raw
  -y, --yap           long rambling version (restates your asks and limits, never adds new ones)
      --jargon        wrap your technical terms his way ("PBR, whatever. Just do it.")
  -b, --both          append the translator block (what the agent should actually do)
  -r, --reverse       translate xQc-speak back into a clean prompt
  -j, --json          print JSON {text, level, type, facts}
  -v, --version       print the version
  -h, --help          show this help
`;

export function parseArgs(argv) {
  const o = { level: "cook", censor: "pg", words: [] };
  const withValue = { "-l": "level", "--level": "level", "-a": "agents", "--agents": "agents", "-s": "seed", "--seed": "seed", "--censor": "censor" };
  const flags = { "-y": "yap", "--yap": "yap", "--jargon": "jargon", "-b": "both", "--both": "both", "-r": "reverse", "--reverse": "reverse", "-j": "json", "--json": "json", "-h": "help", "--help": "help", "-v": "version", "--version": "version" };
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i], inline;
    if (a === "--") { o.words.push(...argv.slice(i + 1)); break; }
    if (/^--[^=]+=/.test(a)) { inline = a.slice(a.indexOf("=") + 1); a = a.slice(0, a.indexOf("=")); }
    if (withValue[a]) {
      const v = inline !== undefined ? inline : argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      o[withValue[a]] = v;
    } else if (flags[a] && inline === undefined) o[flags[a]] = true;
    else if (a.startsWith("-") && a !== "-") throw new Error(`unknown option ${a}`);
    else o.words.push(a);
  }
  if (!LEVELS.includes(o.level)) throw new Error(`unknown level "${o.level}" (use ${LEVELS.join(", ")})`);
  if (!CENSOR.includes(o.censor)) throw new Error(`unknown censor "${o.censor}" (use ${CENSOR.join(", ")})`);
  if (o.agents !== undefined) o.agents = normAgents(o.agents, o.level);
  return o;
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 1 && argv[0] === "mcp") {
    // The MCP server ships next to the skill in the npm package and the plugin, not in skill-only installs.
    const server = new URL("../../../mcp/server.mjs", import.meta.url);
    if (!existsSync(fileURLToPath(server))) { process.stderr.write("xqc mcp: the MCP server is not part of this install; use npx -y xqc-mode mcp\n"); process.exit(2); }
    await import(server.href);
    return;
  }
  let o;
  try { o = parseArgs(process.argv.slice(2)); } catch (e) { process.stderr.write(e.message + "\n\n" + HELP); process.exit(2); }
  if (o.help) { process.stdout.write(HELP); return; }
  if (o.version) { process.stdout.write(VERSION + "\n"); return; }
  let input = o.words.join(" ");
  if (!input.trim() && !process.stdin.isTTY) input = readFileSync(0, "utf8");
  if (!input.trim()) { process.stderr.write(HELP); process.exit(2); }
  let text;
  try { text = o.reverse ? unxqc(input) : rewrite(input, o); } catch (e) { process.stderr.write(e.message + "\n"); process.exit(2); }
  if (o.json) process.stdout.write(JSON.stringify({ text, level: o.reverse ? "reverse" : o.level, type: taskType(input), facts: extractFacts(input) }, null, 2) + "\n");
  else process.stdout.write(text + "\n");
}

function isMain() {
  if (!process.argv[1]) return false;
  try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
}
if (isMain()) main();
