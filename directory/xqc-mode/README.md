# xqc-mode

Prompt like xQc. This plugin rewrites a normal prompt in the style xQc used while vibe-coding games live with Claude Code and Codex in December 2026 ("swarm it", "zerg it", "don't overcook it", "make no mistakes"), and translates that style back into a clean spec. Every fact in your prompt is kept: the voice goes around the content, never instead of it.

## Use

- `xqc: fix the login bug in src/auth.ts. don't touch the tests.` rewrites the prompt, shows it, then does the work from its plain meaning. Hype is never treated as permission.
- `xqc zerg yap jargon: ...` picks a level (`lockin`, `cook`, `zerg`, `rage`) and the add-ons: `yap` for the long rambling version and `jargon` for his technical-words register.
- `/xqc-gen` only writes the rewrite, to copy elsewhere. `/unxqc` translates a rambling prompt into a clean spec.

## About this build

This is the text-only build: a skill, three slash commands and a subagent, with no scripts, hooks or servers. The model writes each rewrite from the skill's style guide, phrasebook and worked examples, which were built from about 515,000 words of stream transcripts. The full version (instant offline engine, CLI, MCP server, Claude Desktop extension) is at https://github.com/rhsiun/xqc-mode.

Version 0.5.0. MIT licensed; see NOTICE.md about the quoted stream excerpts. Unofficial fan project, not affiliated with xQc.
