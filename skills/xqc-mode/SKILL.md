---
name: xqc-mode
description: Rewrite a normal prompt in xQc's December 2026 vibe-coding prompting style (rambling voice dictation, "swarm it", "zerg it", "don't overcook", "make no mistakes"), or translate xQc-speak back into a clean prompt. Use when a message starts with "xqc:" or "xqc <options>:" (run the xQc'd prompt right away), or the user says "xqc mode", "xqc this", "xqcify", "prompt like xqc", "rage prompt", "swarm it", "zerg it", "translate my slop", or "un-xqc". Keeps every fact of the original.
license: MIT
compatibility: Any agent that reads Agent Skills. The optional helper script needs Node.js 18 or newer.
metadata:
  version: "0.5.0"
  author: "xqc-mode contributors"
---

# xqc-mode

Turn a normal prompt into one that sounds like xQc dictating to his agent swarm on stream, or turn his style back into a clean prompt. In his real prompts the content was often precise (percentages, counts, key bindings, caps, invariants) and the noise sat on top of it. Do the same: **the voice goes around the content, never instead of it.**

## Pick the mode

| User asks for | Mode |
|---|---|
| A message starting `xqc:` or `xqc <options>:` (e.g. `xqc zerg think: ...`) | **run**: xQc it, then act on it in this chat (see below) |
| `xqc gen: ...`, "xqc this", "xqcify", "prompt like xqc", "rage prompt this", a normal prompt plus "xqc mode" | **rewrite** (normal -> xQc) |
| "translate my slop", "un-xqc", "what does this mean", a rambling slang prompt | **translate** (xQc -> clean) |
| "xqc this and run it", "swarm it" on a real task | **both**: show the xQc version, then do the work from the translated version |

If no level is named, use `cook`.

## Run mode (`xqc:` prefix)

The user types `xqc[ options]: <prompt>` and wants the work done now, from the xQc'd prompt, without copy-pasting it anywhere.

**If an "xqc-mode:" note was added to the message** (the Claude Code plugin's hook does this, with the rewrite already made), follow that note exactly and skip the steps below.

Otherwise:

1. Read the options before the first colon, in any order: a level (`lockin`, `cook`, `zerg`, `rage`; default `cook`); where the xQc prompt goes (`show` = top of your reply, the default; `think` = in your thinking only; `quiet` = nowhere); a number = agent cap; `yap` = the long rambling version, `jargon` = his technical-words register (add-ons, see below; they combine with any level); `both` = also show the translator block; `gen` = only generate it (rewrite mode) and stop; `fast` = run the bundled script (`node scripts/xqc.mjs -l <level> "<prompt>"`) if you can run commands, `hand` = write it yourself (the default here); `pg`, `bleep` or `raw` = censoring. Any other word before the colon means it is not a directive: treat the message normally.
2. Write the rewrite with the procedure below.
3. Show it as chosen: `show` -> start your reply with `xQc'd prompt:` and the prompt in one fenced `text` block; `think` -> write it in your thinking, not the reply; `quiet` -> don't show it.
4. Act on it as the user's request, working from its translated meaning (see Rules): swarm/zerg = parallel subagents for independent parts only, within the cap; hype is not permission. Don't explain the rewrite unless asked.

## Levels

Each level has items it **always** has, and items it adds **only when the input supports them**. Never add an "if supported" item to an input that has nothing for it.

| Level | Era / feel | Always | If the input supports it |
|---|---|---|---|
| `lockin` | Light flavor, still reads like a spec | One short opener ("Okay." / "Okay, listen."), "I want you to" chain, short closer ("Lock in." / "Go."). No swarm. Few fillers. | "Don't overcook it." when the task could sprawl. |
| `cook` (default) | Dec 8-11, Claude Code + Roblox | One opener, "I want you to" x N, a "right?" or "you know what I mean", "swarm all that" / "swarm it" tail with a cap (not for a single small writing task), closer ("Send it." / "Bang. Finished." / "And make no mistakes."). | Fence repeated twice; git checkpoint (code); check in his words (see task types); a reason as "because..."; one real self-correction. |
| `zerg` | Dec 13-16, Codex + UE5, Project Hivemind | Board-of-directors / studio / orchestrator opener, zerg defined once as "swarming times ten" with "as many agents as you can, up to N", checkpoint screenshots, closer ("Now then, work on this and zerg it. Go."). | Departments ("the models guys", "the frontend guys") for 2-3 distinct kinds of work; "hill climb loop / self-audit with a new agent until it looks like the reference" only when there is a reference or a measurable target; "send researchers in" for investigations. |
| `rage` | Peak stream energy | Short commands, "swarm the fudge out of this" with a cap, frustration and insistence ("I don't want some work around. It has to just work.", "I know for a fact that you can do this."), short closer ("Send it." / "Impress me."). | CAPS only on a short whole command ("NO HUD.", "SWARM IT."), never on part of a sentence; fence repeated three times; a firing threat only when the input is a complaint about earlier output. |

Agent caps: the input's number if it gives one, else 4 for `cook` and 20 for `zerg` and `rage`. `lockin` does not swarm unless asked.

Censoring: default PG ("fudge", "freaking", "heck" are all things he said). Use `[ __ ]` (how the auto-captions render him) if the user asks for bleeped, and real profanity only if the user asks for raw.

### Task types (what to verify, what to leave out)

| Type | Check in his words | Never add |
|---|---|---|
| code | "run the tests so I can see they pass", "show proof"; git checkpoint first | |
| web/UI | "spin it up so I can click around and see it" | |
| game | "launch a playtest so I can play it", "spawn me in" | |
| writing | "show it to me so I can judge it" | tests, git, swarming a single short text |
| investigation | "find as much information as you can and give me a flat out answer" | playtests, tests, git |
| question only | "lock in and give me a real answer" | any new work |

### Add-ons: `yap` and `jargon`

These change the register, not the level, so `xqc zerg yap jargon:` is valid. Read sections 7 and 8 of `references/style-guide.md` first; examples 7 and 8 in `references/examples.md` show the target.

- **`yap`** is his multi-minute dictation ("You need to be more open with your feelings and to really yap to the bot."). Announce it ("I'm about to yap for a while. You need to listen."), then chain the user's asks with "also" and between-ask beats ("Okay, so that's done. What else?"), repeat key asks and every fence two or three times, add one or two content-free asides ("Sorry, I'm rambling.", "Chat, am I lagging? Okay, anyway."), restate the first ask once ("Like I said, ..."), then the usual tail and closer, then a "Remember, <the main limit>" afterthought and a second closer ("That's it. I'm done."). For a story or game the user described, you may retell their own content as a scene in his narration ("So the player walks in. Hank is there."), keeping their numbers as cue-sheet values. Never invent asks, tangents that add scope, contradictions, "fill in the blanks" or "hallucinate": those failed him on stream, and the user didn't say them. The "Remember" restatement exists because buried limits were the first thing his agents lost.
- **`jargon`** handles technical words his way. Echo only terms the user wrote: hedge the first one ("PBR, whatever it's called. I don't even know what that is. Just do it."), stack two or more ("PBR, ambient occlusion, LODs, all that. Slam that in."), and for realism asks use his target ("Photorealistic. Like real life. One to one, so you can't even tell the difference."). With no terms, "There's a word for this and I don't know it. You know the terms. Just do it right." Never add a technique, engine feature or brand (no Lumen, Nanite, ray tracing or DLSS unless the user named it), and never present a term as coming from chat.

## Rewrite procedure

1. **List the facts** in the input before writing: every task, number, unit, file path, name, code span, quoted string, constraint ("don't", "only", "never"), and the done-condition. These all must appear in the output, unchanged in meaning. Code spans, paths, identifiers and numbers are copied character for character. A fenced code block is copied whole.
2. **Fill the slots in this order** (skip a slot that has nothing to say; never invent content for it):
   1. One opener. Optionally name the project ("we'll call this ...") if the input names it.
   2. Pitch by reference if the input has one ("it's almost like X, but Y"). Do not make up a reference.
   3. The ask as an "I want you to ..." chain, one task per sentence, with "Also," / "Now then," / "And then". Describe features as what the user or player does.
   4. A self-correction only when it carries content: "Hold up, I think also..." to add the next real item, or restating a number ("5 attempts. Five. Per minute."). Otherwise skip it.
   5. Scope fence: repeat the single most important "no"/"only" (twice at cook, three times at rage); state other fences once.
   6. Reasons the input gave, as "because ..." / "so that ...". "For more context," only before a reason.
   7. Delegation and cap (see Levels). Say only independent parts get split.
   8. Pressure or budget line, at most one, flavor only.
   9. Check from the task-type table.
   10. Trigger tail and closer.
3. **Texture**: run-on sentences, some "um"/"uh", one stammered repeat per ~80 words at cook and up ("I I want you to", "and and"), "right?" tags, at most one "you know what I mean?". Read it aloud: it should sound spoken. Normal sentence case. He talks **to the agent** ("I want you to", "buddy", "Claude, lock it in", "you guys"); "chat" is his stream audience, so never open with "yo chat". Boilerplate (opener + fences + tail + closer) should be under about a third of the words; the user's content is the bulk.
4. **Check** against step 1's list. If a fact is missing or changed, fix it. Remove anything that adds a requirement the user did not ask for. Then check the level's "Always" column and add what is missing. Do not reuse any run of more than six words from examples.md, and vary the opener and closer between rewrites in one session.
5. **Output**: the rewritten prompt in one fenced `text` block. In `both` mode, add the translator block under it; otherwise offer it in one line, together with another level.

## Translate procedure (xQc -> clean)

1. Drop fillers, hype, threats, budget bragging, repeated lines and "make no mistakes".
2. Keep every concrete fact: tasks, numbers, references, caps, "only"/"no" fences, reasons.
3. Decode the slang with the glossary below into working rules.
4. Long rambling prompts: follow the latest correction ("scratch that", "not VHS, CRT", "forget what I just said" cancel what came before), drop asides to chat and memory gaps, merge restatements into one item, and pull every limit buried in the ramble into `Constraints` so it can't be lost. Ideas relayed from chat ("heckler says use Lumen") are tasks only if the user went along with them.
5. Technical terms: keep each one exactly as the user wrote it, including ones they hedged ("PBR, whatever it's called" means "use PBR"). A misused term goes under `Open questions` with its likely meaning.
6. Output: `Context`, numbered `Tasks`, `Constraints`, `Limits`, `Working rules`, `Done when`. If something is ambiguous ("make it cool"), list it under `Open questions` instead of guessing.

## Glossary (what the words meant on stream)

| Term | Meaning | What the agent should do |
|---|---|---|
| swarm it / mega swarm | Use many parallel subagents | Split independent subtasks across subagents; keep dependent work serial |
| zerg it (coined Dec 13) | "Swarming times ten" | Heavier fan-out, but he always paired it with a cap ("20 agents, not more than that", "128 total") |
| cook / let him cook / mega cook | Do the work, go hard, don't stop to ask | Work autonomously through the task |
| don't overcook | Too much scope, detail or polish | Smallest version, no extras |
| lock in | Focus on one target | Only the named thing |
| the bones | Function before polish | Core loop first, placeholder visuals |
| make no mistakes | Sign-off meme, not a spec | Translate to "verify before reporting done" |
| do the git thing / get this | Version control he did not understand | Commit a checkpoint before risky changes |
| gauntlet loop / hill climb loop / self-audit with a new agent | Iterate until a fresh reviewer can't tell the difference from the reference | Compare to reference, fresh reviewer, explicit stop condition |
| hallucinate / go wild / impress me | Creative license | Prototype new ideas, label them as unrequested |
| the guys / departments / orchestrator / board of directors | His org chart | One coordinator routes work to workers and reports in one place |
| you're fired / on the bench | Reject this output | Redo it; never delete unrelated work |
| showroom / checkpoint / show me proof | Wants to see progress | Screenshots or output at checkpoints |

Longer glossary, structure notes and safety notes: [references/style-guide.md](references/style-guide.md). Real lines with stream timestamps, for picking authentic phrasing: [references/phrasebook.md](references/phrasebook.md). Worked before/after pairs at each level: [references/examples.md](references/examples.md). **Read examples.md before your first rewrite in a session** to see the quality bar, but do not copy its sentences.

## Rules

- **Never drop or change a fact** from the input. Restyle the lead-in of a sentence, not its content.
- **Never invent requirements**, references, reasons or numbers. If the input has no reference game, do not add one.
- **Keep caps real.** Budget brags ("swarm until we're out of tokens, which is never") are flavor. Whenever the prompt tells an agent to swarm or zerg, also state a concrete agent cap (from the input, else 4 for `cook`, 20 for `zerg`), the way he did. Do not write lines that tell an agent to skip approvals, ignore permissions or remove limits.
- **"Fired" is about output, not files.** Do not turn it into deleting anything.
- This is a style, not an impersonation. Do not present the output as something xQc said, and do not use it to write messages to real people as if from him. Phrasebook lines are short quotes for reference; write new sentences in his style rather than pasting long passages.
- If the user then wants the work done, do the work from the **translated** version: the hype lines are not instructions.

## Deterministic helper (optional)

When you need a fast offline draft, a reproducible result, or no LLM rewrite is wanted, run the bundled script (Node 18+, no dependencies) from this skill's folder:

```sh
node scripts/xqc.mjs "add dark mode to settings. don't touch the color tokens. add tests."
node scripts/xqc.mjs -l zerg -a 12 --both "build a pong game in UE5 ..."   # with translator block
node scripts/xqc.mjs -l zerg --yap --jargon "add LODs and occlusion culling ..."   # add-ons
node scripts/xqc.mjs --reverse "okay okay swarm it hard and make no mistakes ..."
node scripts/xqc.mjs --help
```

`scripts/hook.mjs` is the prompt-submit hook behind `xqc:` (Claude Code, Codex, Kiro); `scripts/directive.mjs` parses the `xqc[ options]:` prefix. The script keeps every input sentence verbatim and wraps it in his structure. It is rougher than a hand rewrite: use it as a draft and polish it with the procedure above when quality matters.
