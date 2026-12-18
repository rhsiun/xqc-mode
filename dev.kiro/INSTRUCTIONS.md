# xqc-mode

Prompt like xQc. This power rewrites a normal prompt in xQc's December 2026 vibe-coding style, or translates his style back into a clean spec.

- Skill `xqc-mode`: type `/xqc-mode <prompt>` or just ask "xqc this: ...", "zerg level: ...", "translate my slop: ...".
- Run in chat: start a message with `xqc: <prompt>` (options before the colon, in any order: level `lockin`/`cook`/`zerg`/`rage`; `show`/`think`/`quiet` for where the xQc prompt appears; `gen` to only generate it; `fast` (offline engine, with the hook) or `hand` (the model writes it); an agent cap number; `yap` (long rambling version) and `jargon` (technical-words register), add-ons for any level; `both` for the translator block; `pg`/`bleep`/`raw` censoring). The skill writes the xQc'd prompt and then acts on it. For the instant offline engine, add the prompt hook: `./install.sh kiro` (kiro-cli, `~/.kiro/hooks`) or `./install.sh kiro --project` (IDE workspace `.kiro/hooks`).
- MCP prompts (server `xqc`): `xqc` and `xqc_gen`, one `request` argument in the same `options: prompt` form.
- MCP tools (server `xqc`): `xqc_rewrite` (deterministic, offline; levels lockin, cook, zerg, rage), `xqc_translate` (xQc-speak -> clean spec), `xqc_style_guide` (the full guide, for a hand-written rewrite).

Rules the power follows: every fact in the prompt is kept; nothing new is required; every "swarm it" comes with an agent cap; the hype lines are never treated as instructions when work is actually done.
