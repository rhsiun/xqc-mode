#!/usr/bin/env node
// xqc-mode MCP server: zero dependencies, stdio, newline-delimited JSON-RPC 2.0.
// Speaks both MCP eras: the legacy `initialize` handshake (2024-11-05 .. 2025-11-25)
// and the 2026-07-28 per-request `_meta` version + `server/discover`.
// Only protocol messages go to stdout; diagnostics go to stderr.
import { createInterface } from "node:readline";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { rewrite, unxqc, extractFacts, detectDomain, LEVELS, CENSOR, VERSION } from "../skills/xqc-mode/scripts/xqc.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REFS = join(HERE, "..", "skills", "xqc-mode", "references");
const SERVER_INFO = { name: "xqc-mode", version: VERSION };
const LEGACY = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const MODERN = ["2026-07-28"];
const ALL = [...MODERN, ...LEGACY];
const MAX_INPUT = 20000;

const TOOLS = [
  {
    name: "xqc_rewrite",
    title: "Rewrite a prompt in xQc style",
    description:
      "Rewrite a normal prompt in xQc's Dec 2026 vibe-coding prompting style (voice-dictation ramble, swarm/zerg/cook vocabulary, scope fences, 'launch it so I can see', trigger-word closers). Deterministic and offline. Every sentence of the input is kept, so numbers, paths and names survive. For a hand-crafted, higher-quality rewrite, call xqc_style_guide and write it yourself.",
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string", description: "The normal prompt to restyle" },
        level: { type: "string", enum: LEVELS, description: "lockin (light), cook (default, Dec 8-11 Claude era), zerg (Dec 13-16 Codex era: departments, orchestrator, agent cap, self-audit loop), rage (caps, threats)" },
        agents: { type: "integer", minimum: 1, maximum: 128, description: "Agent cap to state in the prompt (default 4; zerg 20)" },
        censor: { type: "string", enum: CENSOR, description: "pg (default: fudge/freaking), bleep ([ __ ] like the captions), raw" },
        both: { type: "boolean", description: "Append a plain 'translator' block saying what the agent should actually do" },
        seed: { type: "string", description: "Change to get different phrasing for the same prompt" },
      },
      required: ["prompt"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "xqc_translate",
    title: "Translate xQc-speak into a clean prompt",
    description:
      "The 'translator' xQc asked for on Dec 13: turn a rambling, slang-heavy prompt (swarm it, zerg it, don't overcook, do the git thing, gauntlet loop, make no mistakes...) into a clean task list with constraints, limits and decoded working rules.",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string", description: "The xQc-style prompt or transcript excerpt" } },
      required: ["text"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "xqc_style_guide",
    title: "Get the xQc prompting style guide",
    description:
      "Return the style guide (structure, vocabulary glossary, level rules, safety rules) and optionally the phrasebook of real lines, so you can write the xQc-style rewrite yourself with full judgment.",
    inputSchema: {
      type: "object",
      properties: { include_phrasebook: { type: "boolean", description: "Also return the phrasebook of real stream lines (longer)" } },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
];

function readRef(name) {
  try { return readFileSync(join(REFS, name), "utf8"); } catch (e) { return `(${name} not found: ${e.message})`; }
}

function callTool(name, args = {}) {
  const text = (t) => ({ content: [{ type: "text", text: t }], isError: false });
  const bad = (t) => ({ content: [{ type: "text", text: t }], isError: true });
  switch (name) {
    case "xqc_rewrite": {
      const p = args.prompt;
      if (typeof p !== "string" || !p.trim()) return bad("prompt must be a non-empty string");
      if (p.length > MAX_INPUT) return bad(`prompt is longer than ${MAX_INPUT} characters`);
      if (args.level !== undefined && !LEVELS.includes(args.level)) return bad(`level must be one of ${LEVELS.join(", ")}`);
      if (args.censor !== undefined && !CENSOR.includes(args.censor)) return bad(`censor must be one of ${CENSOR.join(", ")}`);
      const out = rewrite(p, { level: args.level, agents: args.agents, censor: args.censor, both: !!args.both, seed: args.seed });
      return { ...text(out), structuredContent: { text: out, level: args.level || "cook", domain: detectDomain(p), facts: extractFacts(p) } };
    }
    case "xqc_translate": {
      const t = args.text;
      if (typeof t !== "string" || !t.trim()) return bad("text must be a non-empty string");
      if (t.length > MAX_INPUT * 5) return bad(`text is longer than ${MAX_INPUT * 5} characters`);
      return text(unxqc(t));
    }
    case "xqc_style_guide":
      return text(readRef("style-guide.md") + (args.include_phrasebook ? "\n\n" + readRef("phrasebook.md") : ""));
    default:
      return null;
  }
}

const send = (m) => process.stdout.write(JSON.stringify(m) + "\n");
const ok = (id, result, modern) => send({ jsonrpc: "2.0", id, result: modern ? { resultType: "complete", ...result } : result });
const err = (id, code, message, data) => send({ jsonrpc: "2.0", id, error: { code, message, ...(data ? { data } : {}) } });

function handle(msg) {
  const { id, method, params = {} } = msg || {};
  const isRequest = id !== undefined && id !== null;
  const reqVer = params?._meta?.["io.modelcontextprotocol/protocolVersion"];
  const modern = typeof reqVer === "string";
  if (modern && !MODERN.includes(reqVer)) {
    if (isRequest) err(id, -32022, "Unsupported protocol version", { supported: ALL, requested: reqVer });
    return;
  }
  switch (method) {
    case "initialize": {
      const v = LEGACY.includes(params.protocolVersion) ? params.protocolVersion : LEGACY[0];
      return ok(id, { protocolVersion: v, capabilities: { tools: {} }, serverInfo: SERVER_INFO }, false);
    }
    case "server/discover":
      return ok(id, { supportedVersions: ALL, capabilities: { tools: {} }, _meta: { "io.modelcontextprotocol/serverInfo": SERVER_INFO } }, true);
    case "ping":
      return ok(id, {}, modern);
    case "tools/list":
      return ok(id, { tools: TOOLS }, modern);
    case "tools/call": {
      const r = callTool(params.name, params.arguments || {});
      if (!r) return err(id, -32602, `Unknown tool: ${params.name}`);
      return ok(id, r, modern);
    }
    default:
      if (typeof method === "string" && method.startsWith("notifications/")) return;
      if (isRequest) err(id, -32601, `Method not found: ${method}`);
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return err(null, -32700, "Parse error"); }
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) return err(null, -32600, "Invalid Request");
  try { handle(msg); } catch (e) {
    console.error(e);
    if (msg?.id != null) err(msg.id, -32603, "Internal error");
  }
});
rl.on("close", () => process.exit(0));
