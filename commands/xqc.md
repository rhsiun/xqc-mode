---
description: xQc your prompt and run it here (options before a colon - level, show/think/quiet, hand/fast, agent cap, both)
argument-hint: "[lockin|cook|zerg|rage] [yap] [jargon] [show|think|quiet] [hand|fast] [N] [both]: <your prompt>"
---
**If an xqc-mode note was added to this message by the plugin's hook, follow that note exactly and ignore the rest of this file.**

Otherwise the hook is not active, so do it by hand with the xqc-mode skill:

1. Parse the input below. Options go before the first colon, in any order: a level (`lockin`, `cook`, `zerg`, `rage`; default `cook`), where the xQc prompt shows (`show` = in your reply, the default; `think` = only in your thinking; `quiet` = nowhere), an agent cap (a number), `yap` (the long rambling version) and `jargon` (his technical-words register), add-ons that combine with any level (see the skill's add-ons section), `both` (also show the translator block), `gen` (only generate: do step 2, reply with it in one fenced `text` block, and stop), `fast` or `hand` (without the hook you always write it by hand, so both mean the same here), and `pg`, `bleep` or `raw` (censoring; default `pg`). With no colon, leading level words count as options. Everything else is the user's prompt.
2. Rewrite the prompt in xQc style at that level with the skill's rewrite procedure (read SKILL.md and `references/examples.md` first if you have not this session). Keep every fact, and state an agent cap (the number given, else 4 for cook and 20 for zerg or rage) whenever it says swarm or zerg.
3. Show it as chosen: `show` -> start your reply with `xQc'd prompt:` and the prompt in one fenced `text` block; `think` -> write it in your thinking only; `quiet` -> don't show it.
4. Then treat that xQc prompt as the user's request and do the work now, in this chat. Take scope and limits from its translated meaning: hype, budget lines and threats are flavor. Swarm/zerg means parallel subagents for independent parts only, within the cap. Never skip approvals or permissions.

Input:

$ARGUMENTS
