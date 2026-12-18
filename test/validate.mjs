// Checks that names and versions agree across every manifest, and SKILL.md frontmatter is spec-only.
import { readFileSync } from "node:fs";
const j = (p) => JSON.parse(readFileSync(new URL("../" + p, import.meta.url), "utf8"));
const pkg = j("package.json"), cp = j(".claude-plugin/plugin.json"), ap = j("plugin.json"), mk = j(".claude-plugin/marketplace.json"), cx = j(".agents/plugins/marketplace.json"), mb = j("mcpb/manifest.json"), sj = j("server.json");
const skill = readFileSync(new URL("../skills/xqc-mode/SKILL.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const fm = skill.match(/^---\n([\s\S]*?)\n---/)[1];
const keys = [...fm.matchAll(/^([a-z-]+):/gm)].map((m) => m[1]);
const errors = [];
const names = { pkg: pkg.name, claude: cp.name, agentPlugins: ap.name, claudeMarket: mk.plugins[0].name, codexMarket: cx.plugins[0].name, desktopExtension: mb.name, skill: fm.match(/^name: (.+)$/m)[1] };
if (new Set(Object.values(names)).size !== 1) errors.push("names differ: " + JSON.stringify(names));
const cli = readFileSync(new URL("../skills/xqc-mode/scripts/xqc.mjs", import.meta.url), "utf8").match(/VERSION = "(.+?)"/)[1];
const versions = { cli, pkg: pkg.version, claude: cp.version, agentPlugins: ap.version, desktopExtension: mb.version, mcpRegistry: sj.version, mcpRegistryNpm: sj.packages[0].version, skill: fm.match(/version: "(.+)"/)[1] };
if (new Set(Object.values(versions)).size !== 1) errors.push("versions differ: " + JSON.stringify(versions));
const allowed = new Set(["name", "description", "license", "compatibility", "metadata", "allowed-tools"]);
for (const k of keys) if (!allowed.has(k)) errors.push(`SKILL.md has non-spec frontmatter key: ${k}`);
const desc = fm.match(/^description: (.+)$/m)[1];
if (desc.length > 1024) errors.push(`description is ${desc.length} chars (max 1024)`);
if (skill.split("\n").length > 500) errors.push("SKILL.md over 500 lines");
// hooks and the plugin's MCP server must point at files that exist
import { existsSync } from "node:fs";
const root = new URL("../", import.meta.url);
const hooks = j("hooks/hooks.json");
for (const h of hooks.hooks?.UserPromptSubmit?.flatMap((e) => e.hooks) || []) {
  const f = h.command.match(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"\s]+)/)?.[1];
  if (!f || !existsSync(new URL(f, root))) errors.push(`hook command points at a missing file: ${h.command}`);
}
for (const [name, srv] of Object.entries(cp.mcpServers || {})) {
  const f = srv.args?.[0]?.replace("${CLAUDE_PLUGIN_ROOT}/", "");
  if (!f || !existsSync(new URL(f, root))) errors.push(`plugin MCP server ${name} points at a missing file`);
}
if (!cp.mcpServers?.xqc) errors.push(".claude-plugin/plugin.json must declare the xqc MCP server (root .mcp.json is the dev/project config)");
// a release needs notes for the version being released
const { notesFor } = await import("../scripts/release-notes.mjs");
if (!notesFor(readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8"), pkg.version)) errors.push(`CHANGELOG.md has no section for ${pkg.version}`);
// `npx xqc-mode` needs a bin named after the package
if (!pkg.bin?.[pkg.name]) errors.push(`package.json bin must include "${pkg.name}" so npx can find the CLI`);
// server.json (official MCP Registry entry) must name this package and start the server, not the CLI.
if (sj.name !== pkg.mcpName) errors.push(`server.json name ${sj.name} != package.json mcpName ${pkg.mcpName}`);
if (sj.packages[0].identifier !== pkg.name) errors.push(`server.json package ${sj.packages[0].identifier} != ${pkg.name}`);
if (!sj.packages[0].packageArguments?.some((a) => a.value === "mcp")) errors.push("server.json must pass the mcp argument");
if (sj.description.length > 100) errors.push(`server.json description is ${sj.description.length} chars (registry max 100)`);
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log("manifests consistent:", names.skill, versions.pkg, `(description ${desc.length} chars, ${skill.split("\n").length} lines)`);
