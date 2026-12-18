#!/usr/bin/env node
// Builds the Claude Desktop extension: dist/xqc-mode-<version>.mcpb
//   node scripts/build-mcpb.mjs            (needs network once for `npx @anthropic-ai/mcpb`)
// Stages only what the MCP server needs, smoke-tests the staged server on its own (so a missing file fails the
// build, not a user's install), then validates the manifest and packs it with the official mcpb CLI.
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MCPB = ["-y", "@anthropic-ai/mcpb@2"];
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const manifest = JSON.parse(readFileSync(join(ROOT, "mcpb/manifest.json"), "utf8"));
const fail = (m) => { console.error(`build-mcpb: ${m}`); process.exit(1); };
if (manifest.version !== pkg.version) fail(`mcpb/manifest.json version ${manifest.version} != package.json ${pkg.version}`);

const stage = mkdtempSync(join(tmpdir(), "xqc-mcpb-"));
try {
  const copy = (from, to = from) => cpSync(join(ROOT, from), join(stage, to), { recursive: true });
  copy("mcpb/manifest.json", "manifest.json");
  copy(".claude-plugin/icon.png", "icon.png");
  copy("LICENSE");
  copy("NOTICE");
  copy("mcp/server.mjs");
  copy("skills/xqc-mode/SKILL.md");
  copy("skills/xqc-mode/scripts/xqc.mjs");
  copy("skills/xqc-mode/scripts/directive.mjs");
  copy("skills/xqc-mode/references");
  writeFileSync(join(stage, "README.md"), `# xqc-mode ${pkg.version}\n\nClaude Desktop extension. Docs: ${pkg.homepage || "https://github.com/rhsiun/xqc-mode"}\n`);

  // the staged server must work with nothing but the staged files
  const calls = [
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
    { jsonrpc: "2.0", id: 3, method: "prompts/get", params: { name: "xqc", arguments: { request: "zerg: fix a.js" } } },
    { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "xqc_style_guide", arguments: {} } },
  ].map((m) => JSON.stringify(m)).join("\n") + "\n";
  const run = spawnSync(process.execPath, [join(stage, "mcp/server.mjs")], { input: calls, encoding: "utf8", env: { ...process.env, XQC_LEVEL: "cook", XQC_SHOW: "output" } });
  const replies = run.stdout.trim().split("\n").map((l) => JSON.parse(l));
  if (replies.length !== 4 || replies.some((r) => r.error)) fail(`staged server smoke test failed:\n${run.stdout}\n${run.stderr}`);
  if (replies[1].result.tools.length !== manifest.tools.length) fail("manifest tools out of step with the server");
  if (!/<xqc_prompt level="zerg">/.test(replies[2].result.messages[0].content.text)) fail("staged prompt did not render");
  if (/not found/.test(replies[3].result.content[0].text)) fail("references missing from the bundle");

  const npx = process.platform === "win32" ? "npx.cmd" : "npx";
  const sh = { stdio: "inherit", shell: process.platform === "win32" };
  if (spawnSync(npx, [...MCPB, "validate", join(stage, "manifest.json")], sh).status !== 0) fail("mcpb validate failed");
  mkdirSync(join(ROOT, "dist"), { recursive: true });
  const out = join(ROOT, "dist", `xqc-mode-${pkg.version}.mcpb`);
  if (spawnSync(npx, [...MCPB, "pack", stage, out], sh).status !== 0) fail("mcpb pack failed");
  console.log(`built ${out} (${Math.round(statSync(out).size / 1024)} KB)`);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
