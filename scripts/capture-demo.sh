#!/usr/bin/env sh
# Re-records docs/demo-session.json: a real Claude Code session with this plugin, which scripts/make-demo.mjs turns
# into docs/demo.svg. It creates a tiny app with a real login bug in a temp dir, runs Claude Code on it headless,
# and keeps only what the demo shows (sandbox paths shortened to ~/demo-app). Costs one short Sonnet session.
#   sh scripts/capture-demo.sh && node scripts/make-demo.mjs
set -eu
REPO=$(cd "$(dirname "$0")/.." && pwd)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
APP="$WORK/demo-app"
mkdir -p "$APP/src" "$APP/test"
cd "$APP"
cat > package.json <<'EOF'
{ "name": "demo-app", "version": "1.0.0", "type": "module", "private": true, "scripts": { "test": "node --test" } }
EOF
cat > src/auth.js <<'EOF'
// Tiny login module for the demo.
const users = new Map([
  ["dana@example.com", { password: "hunter2", name: "Dana" }],
  ["lee@example.com", { password: "correct horse", name: "Lee" }],
]);

export function login(email, password) {
  const user = users.get(email.trim());
  if (!user) return { ok: false, error: "unknown user" };
  if (user.password = password) return { ok: true, name: user.name };
  return { ok: false, error: "wrong password" };
}
EOF
cat > test/auth.test.js <<'EOF'
import { test } from "node:test";
import assert from "node:assert/strict";
import { login } from "../src/auth.js";

test("right password logs in", () => assert.deepEqual(login("dana@example.com", "hunter2"), { ok: true, name: "Dana" }));
test("wrong password is rejected", () => assert.deepEqual(login("dana@example.com", "nope"), { ok: false, error: "wrong password" }));
test("email is case-insensitive", () => assert.equal(login("Lee@Example.com", "correct horse").ok, true));
test("unknown user is rejected", () => assert.equal(login("x@example.com", "a").ok, false));
EOF
git init -q && git add -A && git -c user.name=demo -c user.email=demo@example.com commit -qm init

RUN_PROMPT="xqc rage: fix the login bug in src/auth.js. don't touch the tests."
GEN_PROMPT="xqc gen zerg: add a leaderboard page. only the top 10 players."
claude -p "$RUN_PROMPT" --plugin-dir "$REPO" --model sonnet --output-format stream-json --verbose \
  --permission-mode acceptEdits --allowedTools "Read" "Edit" "Glob" "Grep" "Bash(npm test)" "Bash(npm test:*)" \
  "Bash(git status:*)" "Bash(git add:*)" "Bash(git commit:*)" "Bash(git diff:*)" "Bash(git log:*)" > "$WORK/run.jsonl"
claude -p "$GEN_PROMPT" --plugin-dir "$REPO" --model sonnet 2>/dev/null | grep -v '^Warning' > "$WORK/gen.txt" || true

WORK="$WORK" RUN_PROMPT="$RUN_PROMPT" GEN_PROMPT="$GEN_PROMPT" node - "$REPO" <<'JS'
const fs = require("fs"), { execSync } = require("child_process");
const [repo] = process.argv.slice(2), S = process.env.WORK;
const clean = (t) => String(t).split(S + "/demo-app").join("~/demo-app").split(S).join("~");
const steps = []; let result = null;
for (const e of fs.readFileSync(S + "/run.jsonl", "utf8").trim().split("\n").map(JSON.parse)) {
  if (e.type === "assistant") for (const c of e.message.content) {
    if (c.type === "text") steps.push({ type: "text", text: clean(c.text) });
    if (c.type === "tool_use") steps.push({ type: "tool", id: c.id, name: c.name, input: JSON.parse(clean(JSON.stringify(c.input))) });
  }
  if (e.type === "user" && Array.isArray(e.message?.content)) for (const c of e.message.content) if (c.type === "tool_result") {
    const out = typeof c.content === "string" ? c.content : c.content.map((x) => x.text || "").join("");
    steps.push({ type: "result", tool_use_id: c.tool_use_id, is_error: !!c.is_error, output: clean(out) });
  }
  if (e.type === "result") result = { turns: e.num_turns, cost_usd: Math.round(e.total_cost_usd * 100) / 100, duration_ms: e.duration_ms };
}
const version = execSync("claude --version").toString().split(" ")[0];
const doc = {
  about: "A real Claude Code session with the xqc-mode plugin, captured with `claude -p ... --output-format stream-json` and used to build docs/demo.svg. Sandbox paths are shortened to ~/demo-app; nothing else is changed. See scripts/capture-demo.sh.",
  claude_code_version: version, model: "sonnet", plugin_version: JSON.parse(fs.readFileSync(repo + "/package.json", "utf8")).version,
  run: { cwd: "~/demo-app", prompt: process.env.RUN_PROMPT, steps, result },
  gen: { cwd: "~/demo-app", prompt: process.env.GEN_PROMPT, output: clean(fs.readFileSync(S + "/gen.txt", "utf8")).trim() },
};
fs.writeFileSync(repo + "/docs/demo-session.json", JSON.stringify(doc, null, 2) + "\n");
console.log(`capture-demo: wrote docs/demo-session.json (${steps.length} steps); now run: node scripts/make-demo.mjs`);
JS
