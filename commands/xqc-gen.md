---
description: Only generate the xQc'd version of a prompt, to copy elsewhere (no work is done)
argument-hint: "[lockin|cook|zerg|rage] [yap] [jargon] [hand|fast] [N] [both]: <your prompt>"
---
**If an xqc-mode note was added to this message by the plugin's hook, follow that note exactly and ignore the rest of this file.** (With the hook active and the default fast engine, this command never reaches you: the prompt is shown to the user directly.)

Otherwise use the xqc-mode skill in **rewrite** mode on the input below.

- Options go before the first colon, in any order: a level (`lockin`, `cook`, `zerg`, `rage`; default `cook`), an agent cap (a number), `yap` (the long rambling version) and `jargon` (his technical-words register), add-ons that combine with any level (see the skill's add-ons section), `both` (add the translator block under the rewrite), `fast` or `hand` (without the hook you always write it by hand, so both mean the same here), and `pg`, `bleep` or `raw` (censoring; default `pg`). `show`, `think`, `quiet` and `gen` are accepted and ignored: this command only ever generates. With no colon, leading level words count as options. Everything else is the prompt.
- Read the skill's SKILL.md and `references/examples.md` first. Follow the rewrite procedure: list the facts first, fill the slots in order, keep every fact, include every item in the level's "Always" column, and add an agent cap whenever the rewrite says swarm or zerg.
- Reply with the rewritten prompt in one fenced `text` block, then one short line offering another level or the translator block. Do not start working on the task itself.

Input:

$ARGUMENTS
