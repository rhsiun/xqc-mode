# xqc-mode: prompt like xQc

> "When I say swarm it, it means sub agents out the wazoo. Bang, bang, bang. Everybody's in line." (xQc, Dec 11, 2026)

**xqc-mode** rewrites a normal prompt in the style xQc used while building games live with Claude Code and Codex in December 2026: voice-dictation rambling, "I want you to..." chains, repeated scope fences, "don't overcook", "swarm it", "zerg it", "launch it so I can play it", "and make no mistakes". It also runs the other way: the **translator** he asked for on stream, which turns xQc-speak back into a clean spec.

It is built from about 450,000 words of machine transcripts across nine of his streams and edits (Dec 8-16), not only the viral clips. Every rewrite keeps every fact of your original prompt: numbers, paths, code spans, names and constraints are carried through unchanged. The voice goes around the content.

Unofficial fan project. Not affiliated with or endorsed by xQc.

## What's in the box

| Piece | Where | Works in |
|---|---|---|
| Agent skill `xqc-mode` (the main thing: full style guide, glossary, levels) | `skills/xqc-mode/` | Claude Code, Kiro IDE, kiro-cli, Codex, any Agent Skills client |
| Slash commands `/xqc-mode:xqc`, `/xqc-mode:unxqc` | `commands/` | Claude Code |
| Subagent `xqc-rewriter` | `agents/` (Claude), `kiro/agents/` (Kiro) | Claude Code, Kiro |
| MCP server `xqc` with tools `xqc_rewrite`, `xqc_translate`, `xqc_style_guide` | `mcp/server.mjs` | Any MCP client |
| CLI `xqc` (deterministic, offline, zero dependencies) | `skills/xqc-mode/scripts/xqc.mjs` | Node 18+ |
| Kiro Power (skill + MCP + steering) | `plugin.json`, `mcp.json`, `dev.kiro/` | Kiro IDE, kiro-cli |

## Levels

| Level | Feel |
|---|---|
| `lockin` | Light flavor. Still reads like a spec. No swarming. |
| `cook` (default) | Dec 8-11 Claude era: "It's time for us to cook", "I want you to...", "right?", "don't overcook", "swarm all that, up to 4", "Send it." / "make no mistakes". |
| `zerg` | Dec 13-16 Codex era: board of directors, departments ("the models guys"), "zerging is swarming times ten, as many agents as you can, up to 20", self-audit loops when there is a reference, checkpoint screenshots. |
| `rage` | Short commands, "swarm the fudge out of this", "I don't want some work around. It has to just work." Still keeps every fact and a cap. |

Censoring defaults to PG ("fudge", "freaking", both things he said). `bleep` renders `[ __ ]` like the auto-captions; `raw` is uncensored.

## Example

Input:

```text
Add a dark mode toggle to the settings page. Persist the choice in localStorage. Don't change the existing color tokens. Add tests.
```

`cook` (skill, written by the model):

```text
Okay. Okay. It's time for us to cook. I want you to add a dark mode toggle to the settings page, right? And I want you to persist the choice in localStorage, so when I come back it remembers. Hold up. Don't change the existing color tokens. We're not doing that. We are NOT touching the color tokens. Also, I want you to add tests. Don't overcook it, it's the bones, man. Do the git thing first so we can go back if it's bad. And swarm it, up to 4 agents, only on the parts that don't step on each other. Then spin it up so I can see it with my own eyes, and run the tests, show proof. And make no mistakes.
```

More in [`skills/xqc-mode/references/examples.md`](skills/xqc-mode/references/examples.md).

## Install

Replace `<owner>` with the GitHub account that hosts this repo.

### Claude Code

```sh
/plugin marketplace add <owner>/xqc-mode
/plugin install xqc-mode@xqc-mode
```

Then: `/xqc-mode:xqc zerg build a pong game in UE5 ...`, `/xqc-mode:unxqc <rambling prompt>`, or just say "xqc this: ...". To try it without installing: `claude --plugin-dir ./xqc-mode`.

### Kiro (IDE and CLI) as a Power

- IDE: Powers panel -> Add Custom Power -> Import power from a repository URL -> `https://github.com/<owner>/xqc-mode`.
- CLI: `git clone https://github.com/<owner>/xqc-mode && kiro-cli powers install ./xqc-mode`

Then type `/xqc-mode <prompt>` or say "xqc this". For the subagent: `cp kiro/agents/xqc-rewriter.md ~/.kiro/agents/`.

### Codex

```sh
codex plugin marketplace add <owner>/xqc-mode
```

or skills only: `cp -R skills/xqc-mode ~/.agents/skills/`, then `$xqc-mode`.

### Skills only, any client

```sh
./install.sh                 # kiro + claude + ~/.agents, copies
./install.sh kiro claude --link
./install.sh claude --project   # into ./.claude of the current project
```

### MCP server only

```json
{ "mcpServers": { "xqc": { "command": "node", "args": ["/absolute/path/to/xqc-mode/mcp/server.mjs"] } } }
```

The server speaks both the legacy `initialize` handshake and the 2026-07-28 `server/discover` protocol, has no dependencies, and makes no network calls.

### CLI

```sh
npm install -g ./xqc-mode     # or: node skills/xqc-mode/scripts/xqc.mjs ...
xqc "add dark mode to settings. don't touch the color tokens. add tests."
xqc -l zerg -a 12 --both "build a 3D pong game in UE5. ball speeds up 10% per hit."
xqc -l rage --censor bleep "refactor api/auth.js to async/await"
echo "okay okay swarm it hard, 20 agents max, fix the login bug and make no mistakes" | xqc --reverse
```

The CLI is deterministic (same input and seed give the same output). It inserts your text byte for byte: only the lead-in of a sentence changes, fenced code blocks pass through whole, and the test suite checks that every path, number, code span, quoted string and URL survives at every level. It also gates add-ons by task type (no tests or git for a writing task, no playtest for an investigation). It is rougher than the skill, where the model writes the rewrite by hand from the style guide.

## Rules it follows

- Never drops or changes a fact, never adds a requirement.
- Every "swarm it" or "zerg it" comes with a concrete agent cap, the way he paired "zerg" with "20 agents, not more than that, because my computer cannot handle it". Budget brags are flavor.
- Never writes "skip approvals" or "ignore permissions" into a prompt. "You're fired" is about output, never about deleting files.
- When work is actually done after a rewrite, the agent works from the translated spec, not from the hype.
- It's a style, not an impersonation: don't present output as something he said.

## Sources

- Transcripts and analysis: [ctlst/xqc-vibe-coding](https://github.com/ctlst/xqc-vibe-coding). Related skills: [lucifertrj/xqcstack](https://github.com/lucifertrj/xqcstack) (xQc-speak -> agent behavior). xqc-mode adds the other direction, a phrase-level style model, both eras of vocabulary, and the safety translation.
- Coverage: [Decrypt](https://decrypt.co/385215/xqc-rage-coding-ai-prompt-engineering-officially-dead), [CryptoSlate](https://cryptoslate.com/openais-codex-chief-shows-xqc-how-to-put-up-to-128-ai-agents-to-work-on-his-game/), [MindStudio](https://www.mindstudio.ai/blog/xqc-ai-vibe-coding-streamer), [goremy](https://goremy.ai/blog/articles/xqc-ai-prompting-swarm-mega-cook), [Gizmodo](https://gizmodo.com/streamer-xqc-is-rage-prompting-a-video-game-with-openais-help-he-should-probably-relax-2000852426).

## Development

```sh
npm test            # rewrite fact-preservation, MCP protocol, manifest consistency
claude plugin validate .
```

Bump the version in `package.json`, both `plugin.json` files and the SKILL.md `metadata.version` together; `npm run validate` checks they match.

## License

MIT
