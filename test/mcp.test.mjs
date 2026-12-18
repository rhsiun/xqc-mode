import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const SERVER = fileURLToPath(new URL("../mcp/server.mjs", import.meta.url));

const CLI = fileURLToPath(new URL("../skills/xqc-mode/scripts/xqc.mjs", import.meta.url));

function session(messages, args = [SERVER]) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, args, { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.on("error", reject);
    p.on("close", () => resolve(out.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l))));
    for (const m of messages) p.stdin.write((m && m.raw ? m.raw : JSON.stringify(m)) + "\n");
    p.stdin.end();
  });
}

test("legacy handshake, list and call", async () => {
  const r = await session([
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
    { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "xqc_rewrite", arguments: { prompt: "Add tests to src/a.ts.", level: "zerg", agents: 9 } } },
    { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "xqc_translate", arguments: { text: "okay swarm it hard and make no mistakes. fix the login bug." } } },
    { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "xqc_style_guide", arguments: {} } },
    { jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "xqc_rewrite", arguments: { prompt: "" } } },
    { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "nope", arguments: {} } },
  ]);
  assert.equal(r.length, 7, "notification must get no reply");
  assert.equal(r[0].result.protocolVersion, "2025-06-18");
  assert.deepEqual(r[1].result.tools.map((t) => t.name), ["xqc_rewrite", "xqc_translate", "xqc_style_guide"]);
  assert.match(r[2].result.content[0].text, /src\/a\.ts/);
  assert.match(r[2].result.content[0].text, /9 agents/);
  assert.equal(r[2].result.structuredContent.level, "zerg");
  assert.match(r[3].result.content[0].text, /Fix the login bug/);
  assert.match(r[4].result.content[0].text, /xqc-mode style guide/);
  assert.equal(r[5].result.isError, true);
  assert.equal(r[6].error.code, -32602);
});

test("modern era discover and versioned call", async () => {
  const meta = { "io.modelcontextprotocol/protocolVersion": "2026-07-28" };
  const r = await session([
    { jsonrpc: "2.0", id: 1, method: "server/discover", params: { _meta: meta } },
    { jsonrpc: "2.0", id: 2, method: "tools/list", params: { _meta: meta } },
    { jsonrpc: "2.0", id: 3, method: "tools/list", params: { _meta: { "io.modelcontextprotocol/protocolVersion": "1999-01-01" } } },
    { raw: "not json {" },
    { raw: '"a string"' },
  ]);
  assert.ok(r[0].result.supportedVersions.includes("2026-07-28"));
  assert.equal(r[0].result.resultType, "complete");
  assert.equal(r[1].result.resultType, "complete");
  assert.equal(r[2].error.code, -32022);
  assert.equal(r[3].error.code, -32700);
  assert.equal(r[4].error.code, -32600);
});

test("strict JSON-RPC handling and argument validation", async () => {
  const r = await session([
    { jsonrpc: "2.0", method: "ping" },
    { jsonrpc: "2.0", method: "tools/call", params: { name: "xqc_rewrite", arguments: { prompt: "x" } } },
    { jsonrpc: "2.0", id: 1, method: "tools/call", params: null },
    { id: 2, method: "ping" },
    { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "xqc_rewrite", arguments: { prompt: "fix a.js", agents: 5000 } } },
    { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "xqc_rewrite", arguments: { prompt: "fix a.js", bogus: 1 } } },
    { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "xqc_rewrite", arguments: { prompt: "!!!" } } },
    { jsonrpc: "2.0", id: 6, method: "nope" },
  ]);
  assert.deepEqual(r.map((m) => m.id), [1, 2, 3, 4, 5, 6], "notifications must get no reply");
  assert.equal(r[0].error.code, -32602);
  assert.equal(r[1].error.code, -32600);
  assert.equal(r[2].result.isError, true);
  assert.equal(r[3].result.isError, true);
  assert.equal(r[4].result.isError, true);
  assert.equal(r[5].error.code, -32601);
});

test("MCP prompts: list and get", async () => {
  const r = await session([
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } },
    { jsonrpc: "2.0", id: 2, method: "prompts/list" },
    { jsonrpc: "2.0", id: 3, method: "prompts/get", params: { name: "xqc", arguments: { request: "zerg think 6: Add tests to src/a.ts." } } },
    { jsonrpc: "2.0", id: 4, method: "prompts/get", params: { name: "xqc_gen", arguments: { request: "rage fix the login bug" } } },
    { jsonrpc: "2.0", id: 5, method: "prompts/get", params: { name: "xqc", arguments: { request: "  " } } },
    { jsonrpc: "2.0", id: 6, method: "prompts/get", params: { name: "nope", arguments: {} } },
  ]);
  assert.deepEqual(r[0].result.capabilities, { tools: {}, prompts: {} });
  assert.deepEqual(r[1].result.prompts.map((p) => p.name), ["xqc", "xqc_gen"]);
  const run = r[2].result.messages[0];
  assert.equal(run.role, "user");
  assert.match(run.content.text, /<xqc_prompt level="zerg">[\s\S]*up to 6 agents/i);
  assert.match(run.content.text, /Do not print the xQc prompt in your reply/);
  assert.match(r[3].result.messages[0].content.text, /^Reply with exactly[\s\S]*fix the login bug[\s\S]*Up to 20 agents/);
  assert.equal(r[4].error.code, -32602);
  assert.equal(r[5].error.code, -32602);
});

test("`xqc mcp` (the npm entry point: npx -y xqc-mode mcp) starts the same server", async () => {
  const r = await session([
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
  ], [CLI, "mcp"]);
  assert.equal(r.length, 2);
  assert.equal(r[0].result.serverInfo.name, "xqc-mode");
  assert.deepEqual(r[1].result.tools.map((t) => t.name).sort(), ["xqc_rewrite", "xqc_style_guide", "xqc_translate"]);
});

test("xqc_rewrite takes the yap and jargon add-ons and rejects non-booleans", async () => {
  const init = { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } };
  const p = "Add LODs and occlusion culling to the city map. Don't change the art style.";
  const r = await session([init,
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
    { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "xqc_rewrite", arguments: { prompt: p, yap: true, jargon: true, seed: "a" } } },
    { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "xqc_rewrite", arguments: { prompt: p, yap: "yes" } } },
    { jsonrpc: "2.0", id: 5, method: "prompts/get", params: { name: "xqc_gen", arguments: { request: "zerg yap jargon: " + p } } }]);
  const by = Object.fromEntries(r.map((m) => [m.id, m]));
  const props = by[2].result.tools.find((t) => t.name === "xqc_rewrite").inputSchema.properties;
  assert.equal(props.yap.type, "boolean"); assert.equal(props.jargon.type, "boolean");
  const text = by[3].result.content[0].text;
  assert.match(text, /remember, don't change the art style\./i); assert.match(text, /LODs, occlusion culling|occlusion culling, LODs/i);
  assert.equal(by[4].result.isError, true); assert.match(by[4].result.content[0].text, /yap must be a boolean/);
  assert.match(JSON.stringify(by[5].result), /remember, don't change the art style/i);
});
