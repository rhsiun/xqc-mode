# xqc-mode: prompt like xQc

[![CI](https://github.com/rhsiun/xqc-mode/actions/workflows/ci.yml/badge.svg)](https://github.com/rhsiun/xqc-mode/actions/workflows/ci.yml)

<p align="center"><img src="docs/swarm.jpg" alt="Meme collage of xQc's stream face, repeated across green code-filled screens, with the caption SWARM" width="520"></p>

> "When I say swarm it, it means sub agents out the wazoo. Bang, bang, bang. Everybody's in line." (xQc, Dec 11, 2026)

**xqc-mode** rewrites a normal prompt in the style xQc used while building games live with Claude Code and Codex in December 2026: voice-dictation rambling, "I want you to..." chains, repeated scope fences, "don't overcook", "swarm it", "zerg it", "launch it so I can play it", "and make no mistakes". It also runs the other way: the **translator** he asked for on stream, which turns xQc-speak back into a clean spec.

It is built from about 450,000 words of machine transcripts across nine of his streams and edits (Dec 8-16), not only the viral clips. Every rewrite keeps every fact of your original prompt: numbers, paths, code spans, names and constraints are carried through unchanged. The voice goes around the content.

Unofficial fan project. Not affiliated with or endorsed by xQc.

<p align="center"><img src="docs/demo.svg" alt="A real Claude Code session with the xqc-mode plugin: xqc rage: fix the login bug in src/auth.js. don't touch the tests. Claude shows the xQc'd prompt, fixes it itself without subagents, and npm test passes 4 of 4. Then xqc gen zerg writes a prompt instantly without calling the model." width="860"></p>
<p align="center"><sub>A real Claude Code session with the plugin, condensed. Full transcript: <a href="docs/demo-session.json"><code>docs/demo-session.json</code></a>.</sub></p>

## Quick start

**Install (Claude Code, Node 18+)**, in your terminal:

```sh
claude plugin marketplace add rhsiun/xqc-mode && claude plugin install xqc-mode@xqc-mode
```

or inside Claude Code: `/plugin marketplace add rhsiun/xqc-mode`, then `/plugin install xqc-mode@xqc-mode`. Start a new session and you're set. (Claude Desktop, Codex, Kiro and others: see [Install](#install).)

**Just want a taste first?** No install, any terminal with Node 18+:

```sh
npx xqc-mode -l rage "fix the login bug"
```

**Use it:**

1. **Run it: type `xqc:` before any prompt.** Claude rewrites it in xQc style, then does the work.
   ```text
   xqc: add a dark mode toggle to settings. don't touch the color tokens.
   ```
2. **Turn it up: put options before the colon**, in any order.
   ```text
   xqc zerg: build a pong game        <- level: lockin, cook (default), zerg, rage
   xqc think: ...                     <- xQc prompt goes in Claude's thinking, reply stays clean
   xqc quiet: ...                     <- don't show it, just do the work
   xqc rage 8: ...                    <- agent cap for "swarm it"
   xqc hand: ...                      <- Claude writes the rewrite itself (slower, funnier)
   ```
3. **Just generate it: `xqc gen: <prompt>`.** Shows the xQc'd prompt instantly, sends nothing to the model, costs no tokens. Copy it anywhere.
4. **Translate back: `/xqc-mode:unxqc <rambling prompt>`.** Turns xQc-speak into a clean task list with constraints and limits.
5. **Slash commands:** `/xqc-mode:xqc zerg: ...` (same as the prefix) and `/xqc-mode:xqc-gen ...` (generate only).
6. **Plain English:** "xqc this: ...", "make this a rage prompt", "translate my slop".

**TL;DR:** `xqc:` before any prompt. Add `zerg` or `rage` for more chaos, `gen` for just the text.

## Options and where it works

Options go between `xqc` and the colon, in any order:

| Option | Meaning |
|---|---|
| `lockin` `cook` `zerg` `rage` | Level (default `cook`) |
| `show` | Print the xQc'd prompt at the top of the reply, then do the work (default) |
| `think` | Put the xQc'd prompt only in the model's thinking (view with ctrl+o), keep the reply clean |
| `quiet` | Don't show it anywhere, just do the work |
| `gen` | Only generate it. With the hook it appears instantly and nothing is sent to the model |
| `hand` / `fast` | `fast` (default): the offline engine writes it in a few ms. `hand`: the model writes it from the skill (slower, better) |
| a number | Agent cap for "swarm it" / "zerg it" (default 4, zerg and rage 20) |
| `yap` | Add-on, any level: the long rambling version, like his multi-minute dictations. Repeats your asks and limits and ends with "Remember, ..."; never adds new asks |
| `jargon` | Add-on, any level: wraps the technical terms you wrote his way ("PBR, whatever it's called. Just do it."); never adds techniques you didn't name |
| `both` | Also show the translator block (what the agent should actually do) |
| `pg` `bleep` `raw` | Censoring |

Any other word before the colon means it is not a directive, so ordinary messages that happen to start with "xqc" are left alone. Defaults can be changed with env vars, e.g. in `~/.claude/settings.json`: `"env": { "XQC_LEVEL": "zerg", "XQC_SHOW": "think", "XQC_ENGINE": "hand" }`.

Where it works:

| Client | How |
|---|---|
| Claude Code (plugin) | Built in. The `UserPromptSubmit` hook catches `xqc...:`, `/xqc-mode:xqc` and `/xqc-mode:xqc-gen`, runs the engine, and injects the result. The model acts on the xQc'd prompt while the work itself follows the decoded translator block (caps, fences, no permission skipping). |
| Codex (plugin) | Built in: Codex loads the same `hooks/hooks.json`. Approve it once with `/hooks` (Codex asks you to trust every plugin hook, and again after an update changes it). `gen` blocks the prompt and shows the result, like Claude Code. |
| Kiro IDE and kiro-cli | `./install.sh kiro --project` (IDE: workspace hooks) or `./install.sh kiro` (CLI: `~/.kiro/hooks`) writes `.kiro/hooks/xqc-mode.json`. Kiro shows a blocked prompt's reason only in the hook panel, so there `gen` asks the model to print the prompt verbatim (one short turn). |
| Skills-only installs | `./install.sh claude` / `./install.sh agents` print a hook snippet with the right path for `~/.claude/settings.json` / `~/.codex/hooks.json`. |
| Any MCP client | MCP prompts `xqc` and `xqc_gen`. Claude Desktop: the + menu. Claude Code: `/mcp__xqc__xqc "zerg think: ..."` when you added the server yourself, or `/mcp__plugin_xqc-mode_xqc__xqc "..."` with the plugin installed (plugin users mostly want `xqc:` instead). Quote the request: Claude Code splits MCP prompt arguments on spaces. |
| Anything with the skill but no hook | The skill recognizes the `xqc:` prefix and does the same by hand. |

All hooks run one script, `skills/xqc-mode/scripts/hook.mjs`, which works out which client called it (or takes `--format claude|codex|kiro`). It exits in milliseconds on messages that aren't directives, and on any internal error it lets the prompt through untouched.

## What's in the box

| Piece | Where | Works in |
|---|---|---|
| Agent skill `xqc-mode` (the main thing: full style guide, glossary, levels) | `skills/xqc-mode/` | Claude Code, Kiro IDE, kiro-cli, Codex, any Agent Skills client |
| `xqc:` prompt hook (run in chat, instant `gen`) | `hooks/hooks.json`, `skills/xqc-mode/scripts/hook.mjs` | Claude Code, Codex, Kiro (via `install.sh`) |
| Slash commands `/xqc-mode:xqc` (run), `/xqc-mode:xqc-gen` (generate only), `/xqc-mode:unxqc` | `commands/` | Claude Code |
| Subagent `xqc-rewriter` | `agents/` (Claude), `kiro/agents/` (Kiro) | Claude Code, Kiro |
| MCP server `xqc`: tools `xqc_rewrite`, `xqc_translate`, `xqc_style_guide`; prompts `xqc`, `xqc_gen` | `mcp/server.mjs` | Any MCP client |
| CLI `xqc` (deterministic, offline, zero dependencies) | `skills/xqc-mode/scripts/xqc.mjs` | Node 18+ |
| Claude Desktop extension (`.mcpb`, one click) | `mcpb/manifest.json`, built by `scripts/build-mcpb.mjs`, attached to each [release](https://github.com/rhsiun/xqc-mode/releases/latest) | Claude Desktop |
| Installers for skills-only setups | `install.sh` (macOS, Linux), `install.ps1` (Windows) | Kiro, Claude Code, Codex |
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

### Claude Code

```sh
/plugin marketplace add rhsiun/xqc-mode
/plugin install xqc-mode@xqc-mode
```

Then type `xqc: <prompt>` (or `/xqc-mode:xqc zerg: build a pong game in UE5 ...`) to run it, `xqc gen: <prompt>` or `/xqc-mode:xqc-gen ...` to only generate it, `/xqc-mode:unxqc <rambling prompt>` to translate. Saying "xqc this: ..." still gets you a hand-written rewrite from the skill. To try it without installing: `claude --plugin-dir ./xqc-mode`.

### Claude Desktop (one click)

Download `xqc-mode-<version>.mcpb` from the [latest release](https://github.com/rhsiun/xqc-mode/releases/latest) and double-click it (or Settings -> Extensions -> Install Extension). Pick your default level and where the xQc'd prompt shows in the extension's settings. Then use the `xqc` and `xqc_gen` prompts from the + menu, or ask Claude to use the `xqc_rewrite` / `xqc_translate` tools.

### Kiro (IDE and CLI) as a Power

- IDE: Powers panel -> Add Custom Power -> Import power from a repository URL -> `https://github.com/rhsiun/xqc-mode`.
- CLI: `git clone https://github.com/rhsiun/xqc-mode && kiro-cli powers install ./xqc-mode`

Then type `xqc: <prompt>`, `/xqc-mode <prompt>`, or say "xqc this". For the instant engine on `xqc:` (instead of the model writing the rewrite), add the prompt hook with `./install.sh kiro` (CLI) or `./install.sh kiro --project` (IDE workspace). For the subagent: `cp kiro/agents/xqc-rewriter.md ~/.kiro/agents/`.

### Codex

```sh
codex plugin marketplace add rhsiun/xqc-mode
```

or skills only: `cp -R skills/xqc-mode ~/.agents/skills/`, then `$xqc-mode`. The plugin brings the `xqc:` hook along; run `/hooks` once to trust it.

### Skills only, any client

```sh
./install.sh                 # kiro + claude + ~/.agents, copies; writes the Kiro xqc: hook, prints the others
./install.sh kiro --project     # into ./.kiro, including the workspace hook the Kiro IDE reads
./install.sh --no-hooks         # skills only, no Kiro hook file
./install.sh kiro claude --link
./install.sh claude --project   # into ./.claude of the current project
```

Windows (PowerShell 5.1 or 7), from a clone:

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1                          # kiro + claude + agents into %USERPROFILE%
powershell -ExecutionPolicy Bypass -File .\install.ps1 kiro -Project -Link -Force
```

Switches: `-Link` (junctions, no admin needed), `-Force`, `-Project`, `-NoHooks`, `-Help`; the `--flags` from install.sh work too.

### MCP server only

Any MCP client, straight from npm:

```json
{ "mcpServers": { "xqc": { "command": "npx", "args": ["-y", "xqc-mode", "mcp"] } } }
```

Or from a clone: `{ "command": "node", "args": ["/absolute/path/to/xqc-mode/mcp/server.mjs"] }`. It is also in the [official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.rhsiun/xqc-mode) as `io.github.rhsiun/xqc-mode`.

Besides the tools it offers two MCP prompts, `xqc` (rewrite and act on it) and `xqc_gen` (rewrite only), each with one `request` argument that takes the same `options: prompt` form as the chat prefix. The server speaks both the legacy `initialize` handshake and the 2026-07-28 `server/discover` protocol, has no dependencies, and makes no network calls.

### CLI

```sh
npx xqc-mode "add dark mode to settings"   # no install
npm install -g xqc-mode     # or: node skills/xqc-mode/scripts/xqc.mjs ...
xqc "add dark mode to settings. don't touch the color tokens. add tests."
xqc -l zerg -a 12 --both "build a 3D pong game in UE5. ball speeds up 10% per hit."
xqc -l rage --censor bleep "refactor api/auth.js to async/await"
xqc -l zerg --yap --jargon "add LODs and occlusion culling to the city map. keep 60 FPS."
echo "okay okay swarm it hard, 20 agents max, fix the login bug and make no mistakes" | xqc --reverse
```

The CLI is deterministic (same input and seed give the same output). It inserts your text byte for byte: only the lead-in of a sentence changes, fenced code blocks pass through whole, and the test suite checks that every path, number, code span, quoted string and URL survives at every level. It also gates extras by task type (no tests or git for a writing task, no playtest for an investigation). It is rougher than the skill, where the model writes the rewrite by hand from the style guide.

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
npm test            # rewrite fact-preservation, directives + hook, MCP protocol, manifest consistency
claude plugin validate .
```

Assets: `sh scripts/capture-demo.sh` records a real Claude Code session with the plugin into `docs/demo-session.json` (one short Sonnet run), and `node scripts/make-demo.mjs` renders it as `docs/demo.svg` (it fails if any rendered text is not in the transcript). And `node scripts/make-social.mjs` renders `.github/social-preview.png` with headless Chromium (upload it under Settings -> Social preview).

Releasing:

1. Bump the version in `package.json`, both `plugin.json` files, `mcpb/manifest.json`, `server.json` (twice), the SKILL.md `metadata.version` and `VERSION` in `skills/xqc-mode/scripts/xqc.mjs`, and add a `## [x.y.z]` section to [CHANGELOG.md](CHANGELOG.md). `npm run validate` fails until all of these agree.
2. Push, then `git tag vx.y.z && git push origin vx.y.z`. The release workflow re-runs the tests, checks the tag matches, builds the Claude Desktop extension (`npm run build:mcpb` locally) and publishes the GitHub release with the changelog section as notes.
3. `npm publish` (npm stages it; it goes live after npm's automated review), then `mcp-publisher publish` to update the MCP Registry entry (`server.json`, also part of the version check).

## License

MIT
