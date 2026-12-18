// The option list is documented in several places; keep every one of them in step with the parser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CANONICAL_OPTIONS, parseDirective, defaultsFrom } from "../skills/xqc-mode/scripts/directive.mjs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
// commands/xqc-gen.md only generates, so it must document everything except the display options it ignores
// (it still names them, so this is the full list too).
const DOCS = ["README.md", "skills/xqc-mode/SKILL.md", "commands/xqc.md", "commands/xqc-gen.md", "dev.kiro/INSTRUCTIONS.md"];

test("every documented option word is one the parser accepts", () => {
  for (const w of CANONICAL_OPTIONS) {
    const d = parseDirective(`xqc ${w}: fix a.js`, { defaults: defaultsFrom({}) });
    assert.ok(d && !d.error, `parser rejects documented option "${w}"`);
  }
});

test("every doc that explains the xqc: options lists all of them", () => {
  for (const doc of DOCS) {
    const text = read(doc);
    const missing = CANONICAL_OPTIONS.filter((w) => !text.includes("`" + w + "`"));
    assert.deepEqual(missing, [], `${doc} does not mention: ${missing.join(", ")}`);
  }
});

test("argument hints in the slash commands only offer real options", () => {
  for (const doc of ["commands/xqc.md", "commands/xqc-gen.md"]) {
    const hint = read(doc).match(/^argument-hint: "(.*)"$/m)[1];
    for (const w of hint.match(/\b[a-z]+\b/g).filter((x) => !["your", "prompt", "n"].includes(x)))
      assert.ok(CANONICAL_OPTIONS.includes(w), `${doc} argument-hint offers unknown option "${w}"`);
  }
});

test("generated files (README images, the directory build) are up to date with their sources (demo: the recorded Claude Code session)", async () => {
  const { spawnSync } = await import("node:child_process");
  const { fileURLToPath } = await import("node:url");
  for (const script of ["make-demo.mjs", "build-directory.mjs"]) {
    const r = spawnSync(process.execPath, [fileURLToPath(new URL(`../scripts/${script}`, import.meta.url)), "--check"], { encoding: "utf8" });
    assert.equal(r.status, 0, `${script}: ${r.stderr || r.stdout}`);
  }
});
