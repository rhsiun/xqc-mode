# Changelog

All notable changes to xqc-mode. Versions follow [semver](https://semver.org/); each release on GitHub carries the matching section below.

## [Unreleased]

### Added
- `directory/xqc-mode/`: a text-only build of the plugin (skill, commands, subagent; no hooks, MCP server or scripts) for Anthropic's plugin directory, which accepts only text plugins from organizations that aren't Verified. `scripts/build-directory.mjs` generates it from the sources and the tests fail if it is stale.

## [0.5.0] - 2026-12-18

### Added
- `yap` add-on (`xqc yap:`, `--yap`/`-y`, MCP `yap: true`): the long rambling version, modelled on his multi-minute dictations across all ten streams. It announces the yap, chains your asks with between-ask beats and content-free asides, restates your first ask, and ends with "Remember, <your first limit>" and a second closer. It never adds an ask: on stream, buried limits were the first thing his agents lost, so the rewrite repeats yours instead.
- `jargon` add-on (`xqc jargon:`, `--jargon`, MCP `jargon: true`): wraps the technical terms you wrote his way (the "whatever it's called" hedge, a term stack, his realism line). It never adds a technique you didn't name. Aliases: `ramble`/`yapping`/`long` and `nerd`/`tech`/`technical`.
- Both combine with any level, e.g. `xqc zerg yap jargon: ...`.
- Translator: follows his corrections ("nope, scratch that", "forget what I just said", "not VHS, CRT"), turns chat/heckler relays into the actual ask ("Chat says use Lumen and Nanite" -> "Use Lumen and Nanite."), drops asides and sign-offs, and decodes realism asks into a working rule. It also no longer leaves rewrite filler in `Context` ("If it's bad we can revert.", "Zerging is swarming times ten.", "Work on this.").
- Style guide: the Dec 17 stream, its new vocabulary (pre-cook/cook, human audit, run it in tandem, hill climb over gauntlet loop) and rates, plus sections 7 (yap prompts) and 8 (jargon prompts) with measured lengths and what went wrong. New phrasebook sections and worked examples 7 and 8.

## [0.4.1] - 2026-12-18

### Added
- Published on npm: `npx xqc-mode "..."` runs the rewriter with no install, and `npx -y xqc-mode mcp` starts the MCP server for any MCP client.
- `mcpName` in package.json (`io.github.rhsiun/xqc-mode`) for the official MCP Registry.

### Changed
- The README demo and the social preview now show xqc-mode inside Claude Code: a real session with the plugin (recorded by `scripts/capture-demo.sh`, transcript in `docs/demo-session.json`), rendered by `scripts/make-demo.mjs`, which fails if any text drifts from the transcript.
- "SWARM" meme image at the top of the README (`docs/swarm.jpg`).
- `LICENSE` is now the plain MIT text, so GitHub and package directories detect it; the note about quoted stream excerpts moved to `NOTICE`.

## [0.4.0] - 2026-12-17

### Added
- **Claude Desktop extension** (`xqc-mode-0.4.0.mcpb`, attached to the GitHub release): one-click install, with settings for the default level and where the xQc'd prompt shows. Build it with `npm run build:mcpb`.
- **Windows installer** `install.ps1`, matching `install.sh` (Kiro hook included). Works in Windows PowerShell 5.1 and PowerShell 7.
- Animated terminal demo in the README (`docs/demo.svg`, generated from real CLI output by `scripts/make-demo.mjs`) and a social preview image (`.github/social-preview.png`).
- Release automation: pushing a `v*` tag runs the tests, builds the extension and publishes the release with these notes.

### Changed
- Every doc that explains the `xqc:` options now lists all of them, and a test keeps the docs in step with the parser.
- The installers are covered by automated tests on Linux, macOS and Windows, and a test fails if the README demo drifts from real CLI output.

## [0.3.1] - 2026-12-17

### Added
- `npx github:rhsiun/xqc-mode "..."` runs the rewriter with no install.
- CI on Linux (Node 18, 20, 22), Windows and macOS, plus `claude plugin validate` and an installer smoke test.

### Changed
- Tiny asks ("test", "fix a.js") at the default `cook` level no longer get swarm or git lines unless you give an agent cap; `zerg` and `rage` keep the chaos.
- `zerg` asks for screenshot checkpoints only on web and game tasks.
- The hook varies the phrasing per prompt instead of repeating the same rewrite.

### Fixed
- README gave the wrong MCP prompt command for plugin installs.
- Windows checkouts got CRLF line endings, which broke the manifest check and `install.sh`.

## [0.3.0] - 2026-12-17

### Added
- **Run xQc'd prompts right in the chat:** type `xqc: <prompt>` and the agent acts on the xQc'd version; `xqc gen: <prompt>` only generates it (instantly, with no model turn in Claude Code and Codex). Options before the colon: level, `show`/`think`/`quiet`, `fast`/`hand`, agent cap, `both`, censoring.
- One prompt hook for Claude Code and Codex (bundled with the plugin) and Kiro (written by `install.sh`).
- `/xqc-mode:xqc-gen`; MCP prompts `xqc` and `xqc_gen` for any MCP client.

### Changed
- `/xqc-mode:xqc` now runs the prompt instead of only generating it (use `/xqc-mode:xqc-gen` for that).

### Fixed
- The MCP server failed to start when the repo was opened directly in Claude Code (`${CLAUDE_PLUGIN_ROOT}` is empty outside plugin mode).
- `npm test` on Node 22.

## [0.2.0] - 2026-12-17

### Fixed
- Fixes from QA and a fidelity review of the style against the stream transcripts.

## [0.1.0] - 2026-12-17

### Added
- First release: the `xqc-mode` agent skill (style guide, phrasebook, worked examples), the offline `xqc` CLI, the MCP server (`xqc_rewrite`, `xqc_translate`, `xqc_style_guide`), the Claude Code plugin (slash commands, subagent) and the Kiro Power.

[0.4.1]: https://github.com/rhsiun/xqc-mode/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/rhsiun/xqc-mode/releases/tag/v0.4.0
[0.3.1]: https://github.com/rhsiun/xqc-mode/compare/68538d3...40c75ac
[0.3.0]: https://github.com/rhsiun/xqc-mode/compare/68538d3...981023d
[0.2.0]: https://github.com/rhsiun/xqc-mode/commit/68538d3
[0.1.0]: https://github.com/rhsiun/xqc-mode/commit/3216434
