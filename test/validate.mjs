// Checks that names and versions agree across every manifest, and SKILL.md frontmatter is spec-only.
import { readFileSync } from "node:fs";
const j = (p) => JSON.parse(readFileSync(new URL("../" + p, import.meta.url), "utf8"));
const pkg = j("package.json"), cp = j(".claude-plugin/plugin.json"), ap = j("plugin.json"), mk = j(".claude-plugin/marketplace.json"), cx = j(".agents/plugins/marketplace.json");
const skill = readFileSync(new URL("../skills/xqc-mode/SKILL.md", import.meta.url), "utf8");
const fm = skill.match(/^---\n([\s\S]*?)\n---/)[1];
const keys = [...fm.matchAll(/^([a-z-]+):/gm)].map((m) => m[1]);
const errors = [];
const names = { pkg: pkg.name, claude: cp.name, agentPlugins: ap.name, claudeMarket: mk.plugins[0].name, codexMarket: cx.plugins[0].name, skill: fm.match(/^name: (.+)$/m)[1] };
if (new Set(Object.values(names)).size !== 1) errors.push("names differ: " + JSON.stringify(names));
const cli = readFileSync(new URL("../skills/xqc-mode/scripts/xqc.mjs", import.meta.url), "utf8").match(/VERSION = "(.+?)"/)[1];
const versions = { cli, pkg: pkg.version, claude: cp.version, agentPlugins: ap.version, skill: fm.match(/version: "(.+)"/)[1] };
if (new Set(Object.values(versions)).size !== 1) errors.push("versions differ: " + JSON.stringify(versions));
const allowed = new Set(["name", "description", "license", "compatibility", "metadata", "allowed-tools"]);
for (const k of keys) if (!allowed.has(k)) errors.push(`SKILL.md has non-spec frontmatter key: ${k}`);
const desc = fm.match(/^description: (.+)$/m)[1];
if (desc.length > 1024) errors.push(`description is ${desc.length} chars (max 1024)`);
if (skill.split("\n").length > 500) errors.push("SKILL.md over 500 lines");
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log("manifests consistent:", names.skill, versions.pkg, `(description ${desc.length} chars, ${skill.split("\n").length} lines)`);
