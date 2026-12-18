#!/usr/bin/env node
// Builds directory/xqc-mode/: a text-only copy of the plugin for Anthropic's plugin directory
// (claude.ai/directory/manage, "Plugin path" = directory/xqc-mode). Organizations that aren't Verified may list only
// Markdown, JSON and images there: no hooks, no local MCP server, no scripts. Without them the skill writes every
// rewrite by hand, which the full plugin calls the `hand` engine.
//
//   node scripts/build-directory.mjs           write the folder
//   node scripts/build-directory.mjs --check   exit 1 if the folder is out of date (run by the tests)
//
// Every edit below must match its source exactly once, so a change to the sources fails the build instead of
// silently shipping a stale or half-patched copy.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "directory", "xqc-mode");
const REPO = "https://github.com/rhsiun/xqc-mode";
const read = (p) => readFileSync(join(ROOT, p), "utf8");

function patch(name, text, edits) {
  for (const [from, to] of edits) {
    const n = text.split(from).length - 1;
    if (n !== 1) throw new Error(`build-directory: ${name}: expected 1 match, found ${n}, for: ${from.slice(0, 80)}`);
    text = text.replace(from, () => to);
  }
  if (/scripts\/|\.mjs\b|\bhook\b/i.test(text)) throw new Error(`build-directory: ${name} still mentions scripts or the hook`);
  return text;
}

const NO_ENGINE = "accepted; with no scripts here you always write it by hand, so both mean the same";

function build() {
  const files = new Map(); // relative path -> string | Buffer
  const pkg = JSON.parse(read("package.json"));

  const plugin = JSON.parse(read(".claude-plugin/plugin.json"));
  delete plugin.mcpServers;
  delete plugin.network;
  plugin.homepage = REPO;
  plugin.repository = REPO;
  files.set(".claude-plugin/plugin.json", JSON.stringify(plugin, null, 2) + "\n");
  files.set(".claude-plugin/icon.png", readFileSync(join(ROOT, ".claude-plugin/icon.png")));

  const skill = read("skills/xqc-mode/SKILL.md");
  const helper = skill.indexOf("## Deterministic helper (optional)");
  if (helper < 0) throw new Error("build-directory: SKILL.md has no 'Deterministic helper' section");
  files.set("skills/xqc-mode/SKILL.md", patch("SKILL.md", skill.slice(0, helper), [
    ["compatibility: Any agent that reads Agent Skills. The optional helper script needs Node.js 18 or newer.",
     "compatibility: Any agent that reads Agent Skills. Text only: the model writes every rewrite."],
    ['**If an "xqc-mode:" note was added to the message** (the Claude Code plugin\'s hook does this, with the rewrite already made), follow that note exactly and skip the steps below.\n\nOtherwise:\n\n', ""],
    ['`fast` = run the bundled script (`node scripts/xqc.mjs -l <level> "<prompt>"`) if you can run commands, `hand` = write it yourself (the default here);',
     `\`fast\` and \`hand\` are ${NO_ENGINE};`],
  ]) + `## Offline engine\n\nThis is the text-only build of xqc-mode. The full version at ${REPO} adds an instant offline rewriter for the \`xqc:\` prefix, a CLI and an MCP server.\n`);
  for (const f of readdirSync(join(ROOT, "skills/xqc-mode/references")))
    files.set(`skills/xqc-mode/references/${f}`, read(`skills/xqc-mode/references/${f}`));

  files.set("commands/xqc.md", patch("commands/xqc.md", read("commands/xqc.md"), [
    ["**If an xqc-mode note was added to this message by the plugin's hook, follow that note exactly and ignore the rest of this file.**\n\nOtherwise the hook is not active, so do it by hand with the xqc-mode skill:", "Do it with the xqc-mode skill:"],
    ["`fast` or `hand` (without the hook you always write it by hand, so both mean the same here)", `\`fast\` or \`hand\` (${NO_ENGINE})`],
  ]));
  files.set("commands/xqc-gen.md", patch("commands/xqc-gen.md", read("commands/xqc-gen.md"), [
    ["**If an xqc-mode note was added to this message by the plugin's hook, follow that note exactly and ignore the rest of this file.** (With the hook active and the default fast engine, this command never reaches you: the prompt is shown to the user directly.)\n\nOtherwise use", "Use"],
    ["`fast` or `hand` (without the hook you always write it by hand, so both mean the same here)", `\`fast\` or \`hand\` (${NO_ENGINE})`],
  ]));
  files.set("commands/unxqc.md", patch("commands/unxqc.md", read("commands/unxqc.md"), []));
  files.set("agents/xqc-rewriter.md", patch("agents/xqc-rewriter.md", read("agents/xqc-rewriter.md"), []));

  files.set("LICENSE", read("LICENSE"));
  files.set("NOTICE.md", read("NOTICE"));
  files.set("README.md", `# xqc-mode

Prompt like xQc. This plugin rewrites a normal prompt in the style xQc used while vibe-coding games live with Claude Code and Codex in December 2026 ("swarm it", "zerg it", "don't overcook it", "make no mistakes"), and translates that style back into a clean spec. Every fact in your prompt is kept: the voice goes around the content, never instead of it.

## Use

- \`xqc: fix the login bug in src/auth.ts. don't touch the tests.\` rewrites the prompt, shows it, then does the work from its plain meaning. Hype is never treated as permission.
- \`xqc zerg yap jargon: ...\` picks a level (\`lockin\`, \`cook\`, \`zerg\`, \`rage\`) and the add-ons: \`yap\` for the long rambling version and \`jargon\` for his technical-words register.
- \`/xqc-gen\` only writes the rewrite, to copy elsewhere. \`/unxqc\` translates a rambling prompt into a clean spec.

## About this build

This is the text-only build: a skill, three slash commands and a subagent, with no scripts, hooks or servers. The model writes each rewrite from the skill's style guide, phrasebook and worked examples, which were built from about 515,000 words of stream transcripts. The full version (instant offline engine, CLI, MCP server, Claude Desktop extension) is at ${REPO}.

Version ${pkg.version}. MIT licensed; see NOTICE.md about the quoted stream excerpts. Unofficial fan project, not affiliated with xQc.
`);
  return files;
}

function listFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? listFiles(join(dir, f)) : [join(dir, f)]));
}

const files = build();
if (process.argv.includes("--check")) {
  const stale = [];
  for (const [p, body] of files) {
    const f = join(OUT, p);
    if (!existsSync(f) || !Buffer.from(body).equals(readFileSync(f))) stale.push(p);
  }
  for (const f of listFiles(OUT)) if (!files.has(relative(OUT, f).split("\\").join("/"))) stale.push(`${relative(OUT, f)} (extra)`);
  if (stale.length) { console.error(`build-directory: directory/xqc-mode is out of date (${stale.join(", ")}). Run: node scripts/build-directory.mjs`); process.exit(1); }
  console.log("build-directory: directory/xqc-mode is up to date");
} else {
  rmSync(OUT, { recursive: true, force: true });
  for (const [p, body] of files) { mkdirSync(dirname(join(OUT, p)), { recursive: true }); writeFileSync(join(OUT, p), body); }
  console.log(`build-directory: wrote ${files.size} files to directory/xqc-mode`);
}
