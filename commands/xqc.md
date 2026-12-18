---
description: Rewrite a prompt in xQc's vibe-coding style (levels lockin, cook, zerg, rage)
argument-hint: "[lockin|cook|zerg|rage] [--both] <your prompt>"
---
Use the xqc-mode skill in **rewrite** mode on the input below.

- If the first word is `lockin`, `cook`, `zerg` or `rage`, use it as the level and drop it from the prompt. Otherwise use `cook`.
- If the input contains `--both`, remove the flag and add the translator block under the rewrite.
- Read the skill's SKILL.md and `references/examples.md` first. Follow the rewrite procedure: list the facts first, fill the slots in order, keep every fact, include every item in the level's "Must include" column, and add an agent cap whenever the rewrite says swarm or zerg.
- Reply with the rewritten prompt in one fenced `text` block, then one short line offering another level or the translator block. Do not start working on the task itself.

Input:

$ARGUMENTS
