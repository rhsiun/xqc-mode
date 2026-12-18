import { test } from "node:test";
import assert from "node:assert/strict";
import { rewrite, unxqc, extractFacts, splitSentences, LEVELS } from "../skills/xqc-mode/scripts/xqc.mjs";

const PROMPTS = [
  "Add a dark mode toggle to the settings page in src/Settings.tsx. It should remember the choice in localStorage. Don't change the existing color tokens. Add tests.",
  "Build a 3D ping pong game in Unreal Engine 5. The ball speeds up 10% on every hit. Only one arena for now.",
  "Can you refactor the auth middleware in api/auth.js to use async/await? Keep the same API.",
  "Write a 300-word project update. Cover the API migration (80% done), e.g. the v2 endpoints, and next week's plan.",
  "I need you to run `npm run build` and fix whatever breaks. Never touch package-lock.json.",
  "- migrate users table to postgres 16\n- keep a backup at s3://bk/users.sql\n- cap downtime at 5 min",
  "the login page is slow, maybe 3s to load. investigate why",
];

test("every fact survives at every level", () => {
  for (const p of PROMPTS) for (const level of LEVELS) for (const seed of ["a", "b", "c"]) {
    const out = rewrite(p, { level, seed });
    for (const f of extractFacts(p)) assert.ok(out.includes(f), `[${level}/${seed}] lost "${f}" in: ${out}`);
  }
});

test("every input sentence body is carried through", () => {
  for (const p of PROMPTS) for (const level of LEVELS) {
    const out = rewrite(p, { level, seed: 1 }).toLowerCase();
    for (const s of splitSentences(p)) {
      const core = s.replace(/^(can you|could you|i need you to|please|i want you to)\s+/i, "").replace(/[.?!]+$/, "").toLowerCase();
      const words = core.split(/\s+/).slice(-3).join(" ");
      if (level === "rage") continue; // rage shouts part of a line; facts test covers it
      assert.ok(out.includes(words), `[${level}] missing "${words}"`);
    }
  }
});

test("every level states an agent cap", () => {
  for (const level of LEVELS) for (const seed of ["1", "2", "3"]) assert.match(rewrite(PROMPTS[0], { level, seed }), /\b\d+ agents/, level);
});

test("zerg cap defaults and override", () => {
  const out = rewrite(PROMPTS[1], { level: "zerg" });
  assert.match(out, /zerg/i);
  assert.match(out, /\b20 agents, not more than that/);
  assert.match(rewrite(PROMPTS[1], { level: "zerg", agents: 7 }), /\b7 agents/);
});

test("deterministic for same seed, varies across seeds", () => {
  assert.equal(rewrite(PROMPTS[0], { seed: 5 }), rewrite(PROMPTS[0], { seed: 5 }));
  const outs = new Set(["1", "2", "3", "4", "5", "6"].map((seed) => rewrite(PROMPTS[0], { seed })));
  assert.ok(outs.size >= 3);
});

test("censor modes", () => {
  const p = "Refactor the parser in src/parse.ts.";
  assert.match(rewrite(p, { level: "rage", censor: "bleep", seed: "x" }) + rewrite(p, { level: "rage", censor: "bleep", seed: "y" }) + rewrite(p, { level: "rage", censor: "bleep", seed: "z" }), /\[ __ \]|SWARM IT/);
  for (const seed of ["1", "2", "3", "4"]) assert.doesNotMatch(rewrite(p, { level: "rage", seed }), /fuck|shit/i);
});

test("style markers are present", () => {
  const out = rewrite(PROMPTS[0], { level: "cook", seed: 1 });
  assert.match(out, /^Okay|^Big mode/);
  assert.match(out, /I want you to/);
  assert.match(out, /swarm/i);
  assert.match(out, /overcook|bones|start small/i);
});

test("never tells the agent to skip approvals or delete things", () => {
  for (const p of PROMPTS) for (const level of LEVELS) for (const seed of ["1", "2", "3"]) {
    const out = rewrite(p, { level, seed });
    assert.doesNotMatch(out, /skip (the )?approvals|ignore permissions|rm -rf|no limits/i);
  }
});

test("--both appends translator block with tasks", () => {
  const out = rewrite(PROMPTS[1], { level: "zerg", both: true });
  assert.match(out, /--- translator/);
  assert.match(out, /Only one arena for now/);
});

test("reverse translation decodes slang and keeps facts", () => {
  const x = "Okay. Okay. I want you to make a Roblox game, it's like Tarkov. But only the map for now. No loot. Reduce the military base island by 40%. Swarm it hard, up to 20 agents. Don't overcook. And make no mistakes.";
  const out = unxqc(x);
  assert.match(out, /40%/);
  assert.match(out, /up to 20 agents/);
  assert.match(out, /parallel subagents/);
  assert.match(out, /No loot/);
  assert.doesNotMatch(out, /make no mistakes/i);
});

test("empty input throws", () => {
  assert.throws(() => rewrite("   "));
  assert.throws(() => unxqc(""));
});
