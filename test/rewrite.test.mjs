import { test } from "node:test";
import assert from "node:assert/strict";
import { rewrite, unxqc, extractFacts, splitSentences, parseArgs, LEVELS, CENSOR } from "../skills/xqc-mode/scripts/xqc.mjs";

const PROMPTS = [
  "Add a dark mode toggle to the settings page in src/Settings.tsx. It should remember the choice in localStorage. Don't change the existing color tokens. Add tests.",
  "Build a 3D ping pong game in Unreal Engine 5. The ball speeds up 10% on every hit. Only one arena for now.",
  "Can you refactor the auth middleware in api/auth.js to use async/await? Keep the same API.",
  "Write a 300-word project update. Cover the API migration (80% done), e.g. the v2 endpoints, and next week's plan.",
  "I need you to run `npm run build` and fix whatever breaks. Never touch package-lock.json.",
  "- migrate users table to postgres 16\n- keep a backup at s3://bk/users.sql\n- cap downtime at 5 min",
  "the login page is slow, maybe 3s to load. investigate why",
  "Move the config to ../shared/config.json. Loop over 1..10 and run `cd .. && ls`.",
  'Set the indent to `a  b` and keep "x   y".',
  "Rename the variable userName to accountName in the settings module for the profile screen.",
  "Fetch https://api.example.com/v1/items?limit=50. Cache it for 5 minutes.",
];
const SEEDS = ["a", "b", "c", "d"];

test("every fact survives byte-for-byte at every level and censor", () => {
  for (const p of PROMPTS) for (const level of LEVELS) for (const censor of CENSOR) for (const seed of SEEDS) {
    const out = rewrite(p, { level, seed, censor });
    for (const f of extractFacts(p)) assert.ok(out.includes(f), `[${level}/${censor}/${seed}] lost ${JSON.stringify(f)} in: ${out}`);
  }
});

test("every input sentence is carried through verbatim (after its lead-in)", () => {
  for (const p of PROMPTS) for (const level of LEVELS) {
    const out = rewrite(p, { level, seed: 1 }).toLowerCase();
    for (const s of splitSentences(p.toLowerCase())) {
      const tail = s.replace(/[.?!:]+$/, "").split(" ").slice(-4).join(" ");
      assert.ok(out.includes(tail), `[${level}] missing "${tail}" in: ${out}`);
    }
  }
});

test("fenced code blocks pass through unchanged", () => {
  const code = "```js\nfunction a(x) {\n  return x.b();\n}\n- not a bullet\n1. not a list\n```";
  for (const level of LEVELS) assert.ok(rewrite(`Refactor this:\n${code}\nKeep the signature.`, { level }).includes(code), level);
});

test("proper nouns and identifiers keep their case; rage does not shout user text", () => {
  const out = rewrite("Add tests. Postgres is slow on big tables. Python scripts should be ported.", { seed: "a" });
  assert.match(out, /Postgres is slow/);
  assert.match(out, /Python scripts/);
  for (const seed of SEEDS) assert.match(rewrite(PROMPTS[9], { level: "rage", seed }), /userName to accountName in the settings module/);
});

test("swarming levels state a cap; lockin does not swarm", () => {
  for (const level of ["cook", "zerg", "rage"]) for (const seed of SEEDS) assert.match(rewrite(PROMPTS[0], { level, seed }), /\b\d+ agents?\b/, level);
  for (const seed of SEEDS) assert.doesNotMatch(rewrite(PROMPTS[0], { level: "lockin", seed }), /swarm|zerg/i);
  assert.match(rewrite(PROMPTS[1], { level: "zerg", seed: 1 }), /up to 20 agents/);
  assert.match(rewrite(PROMPTS[1], { level: "zerg", agents: 7, seed: 1 }), /up to 7 agents/);
  assert.match(rewrite("fix a.js", { agents: 1, seed: 2 }), /1 agent\b/);
  assert.throws(() => rewrite("fix a.js", { agents: 500 }));
  assert.throws(() => rewrite("fix a.js", { agents: "lots" }));
});

test("task-type gating: no tests or git for writing; investigation gets an answer, not a playtest", () => {
  for (const level of LEVELS) for (const seed of SEEDS) {
    const w = rewrite(PROMPTS[3], { level, seed });
    assert.doesNotMatch(w, /run the tests|git thing/i, `${level}/${seed}: ${w}`);
    const i = rewrite("Investigate why p99 latency jumped from 200ms to 900ms.", { level, seed });
    assert.doesNotMatch(i, /playtest|play it|run the tests/i, i);
    assert.doesNotMatch(rewrite("Set the log level to debug in config.yaml.", { level, seed }), /play/i);
  }
});

test("questions stay questions and add no work", () => {
  const out = rewrite("What does this function do? Why is it slow?", { seed: 1 });
  assert.match(out, /do\? Why is it slow\?/);
  assert.doesNotMatch(out, /git thing|run the tests|swarm/i);
});

test("'stop doing X' is a fence, 'stop the server' is a task", () => {
  assert.doesNotMatch(rewrite("Stop the dev server after the tests finish.", { seed: 1, both: true }), /Hard constraints/);
  assert.match(rewrite("Stop adding new endpoints. Fix the login bug.", { seed: 1, both: true }), /Hard constraints:\n  - Stop adding new endpoints/);
});

test("deterministic per seed, varied across seeds, low boilerplate repetition", () => {
  assert.equal(rewrite(PROMPTS[0], { seed: 5 }), rewrite(PROMPTS[0], { seed: 5 }));
  const outs = ["1", "2", "3", "4", "5", "6", "7", "8"].map((seed) => rewrite(PROMPTS[0], { seed }));
  assert.ok(new Set(outs).size >= 6);
  const opener = outs.map((o) => o.split(/(?<=[.?])\s/)[0]);
  assert.ok(new Set(opener).size >= 3, "openers too uniform");
});

test("censor modes differ where a curse slot is used", () => {
  const texts = (c) => SEEDS.concat(["e", "f", "g", "h"]).map((seed) => rewrite("Refactor the parser in src/parse.ts.", { level: "rage", censor: c, seed })).join("\n");
  assert.match(texts("bleep"), /\[ __ \]/);
  assert.match(texts("pg"), /fudge/);
  assert.doesNotMatch(texts("pg"), /fuck|shit|\[ __ \]/i);
});

test("style markers present at cook", () => {
  const out = rewrite(PROMPTS[0], { level: "cook", seed: 1 });
  assert.match(out, /^(Okay|Big mode|It's time)/);
  assert.match(out, /I want you to/);
  assert.match(out, /swarm/i);
});

test("never tells the agent to skip approvals or delete things", () => {
  for (const p of PROMPTS) for (const level of LEVELS) for (const seed of SEEDS)
    assert.doesNotMatch(rewrite(p, { level, seed }), /skip (the )?approvals|ignore permissions|rm -rf|no limits|STOP WASTING/i);
});

test("--both translator block", () => {
  const out = rewrite(PROMPTS[1], { level: "zerg", both: true });
  assert.match(out, /--- translator/);
  assert.match(out, /Only one arena for now/);
  assert.match(out, /Done when: a playable build/);
});

test("reverse: decodes slang, keeps facts, does not eat content words", () => {
  const out = unxqc("Okay. Okay. I want you to make a Roblox game, it's like Tarkov. But only the map for now. No loot. Reduce the military base island by 40%. Swarm it hard, up to 20 agents. Don't overcook. And make no mistakes.");
  assert.match(out, /40%/);
  assert.match(out, /max 20 agents/);
  assert.match(out, /parallel subagents/);
  assert.match(out, /No loot/);
  assert.doesNotMatch(out, /make no mistakes/i);
  const w = unxqc("Okay. Don't touch the tokens file. Fix the CPU spike in worker.js. Keep the money column as a decimal. Make the ok button blue. Fix the chat widget.");
  for (const f of ["tokens file", "CPU spike in worker.js", "money column", "ok button", "chat widget"]) assert.match(w, new RegExp(f), w);
});

test("reverse: README example and caps in either order", () => {
  const out = unxqc("okay okay swarm it hard, 20 agents max, fix the login bug and make no mistakes");
  assert.match(out, /Tasks:\n1\. Fix the login bug/);
  assert.match(out, /max 20 agents/);
  const c = unxqc("Zerg it, max 12 agents. Also up to 3 instances of the db. Swarm it with 20 agents max.");
  assert.match(c, /max 12 agents; max 20 agents/);
  assert.match(c, /3 instances of the db/);
  assert.match(unxqc("Okay okay. Deploy. Test."), /1\. Deploy\.\n2\. Test\./);
});

test("reverse round trip recovers tasks and constraints at every level", () => {
  const src = "Add a dark mode toggle to the settings page. Persist the choice in localStorage. Don't change the existing color tokens. Add tests.";
  for (const level of LEVELS) for (const seed of SEEDS) {
    const back = unxqc(rewrite(src, { level, seed }));
    for (const want of ["Add a dark mode toggle to the settings page", "Persist the choice in localStorage", "Don't change the existing color tokens", "Add tests"])
      assert.ok(back.toLowerCase().includes(want.toLowerCase()), `[${level}/${seed}] round trip lost "${want}":\n${back}`);
    assert.doesNotMatch(back, /\bguys\b|git thing|so i can|not doing that/i, `[${level}/${seed}] template leaked:\n${back}`);
  }
});

test("bad input and CLI args", () => {
  assert.throws(() => rewrite("   "));
  assert.throws(() => rewrite("!!!"));
  assert.throws(() => unxqc(""));
  assert.throws(() => parseArgs(["--foo", "hi"]));
  assert.throws(() => parseArgs(["-a", "abc", "hi"]));
  assert.equal(parseArgs(["--level=zerg", "hi"]).level, "zerg");
});

test("extractFacts is clean and linear", () => {
  const f = extractFacts("Fetch https://api.example.com/v1/items?limit=50. Fix src/app.ts. Do these:\n1. a\n3. b");
  assert.ok(f.includes("https://api.example.com/v1/items?limit=50"));
  assert.ok(f.includes("src/app.ts"));
  assert.ok(!f.some((x) => /\.$|\s$/.test(x)), JSON.stringify(f));
  const t = Date.now();
  extractFacts("a".repeat(20000) + " " + "b/".repeat(5000));
  assert.ok(Date.now() - t < 200);
});

test("tiny asks at cook get no swarm or git scaffolding; zerg/rage and explicit caps keep it", () => {
  for (const seed of SEEDS) {
    for (const p of ["test", "fix a.js", "deploy it now"]) assert.doesNotMatch(rewrite(p, { seed }), /swarm|zerg|git thing|\bagents?\b/i, `${p}/${seed}`);
    assert.match(rewrite("test", { level: "rage", seed }), /\b20 agents\b/);
    assert.match(rewrite("test", { level: "zerg", seed }), /\b20 agents\b/);
    assert.match(rewrite("fix a.js", { agents: 3, seed }), /\b3 agents\b/);
  }
});

test("zerg asks for screenshots only when there is something to look at", () => {
  for (const seed of [...SEEDS, "e", "f", "g", "h"]) {
    for (const p of ["Fix the race condition in queue.go.", "Investigate why p99 latency jumped.", "Refactor src/parse.ts to async/await."])
      assert.doesNotMatch(rewrite(p, { level: "zerg", seed }), /screenshot/i, `${p}/${seed}`);
    assert.match(rewrite("Fix the race condition in queue.go.", { level: "zerg", seed }), /checkpoint|little updates/i);
  }
  const shots = ["a", "b", "c", "d"].filter((seed) => /screenshot/i.test(rewrite("Add a navbar to the landing page.", { level: "zerg", seed })));
  assert.ok(shots.length === 4, "web tasks keep screenshot checkpoints");
});
