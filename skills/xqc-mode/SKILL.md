---
name: xqc-mode
description: Rewrite a normal prompt in xQc's December 2026 vibe-coding prompting style (rambling voice dictation, "swarm it", "zerg it", "don't overcook", "make no mistakes"), or translate xQc-speak back into a clean prompt. Use when the user says "xqc mode", "xqc this", "xqcify", "prompt like xqc", "rage prompt", "swarm it", "zerg it", "translate my slop", or "un-xqc". Keeps every fact of the original.
license: MIT
compatibility: Any agent that reads Agent Skills. The optional helper script needs Node.js 18 or newer.
metadata:
  version: "0.1.0"
  author: "xqc-mode contributors (unofficial fan project, not affiliated with xQc)"
---

# xqc-mode

Turn a normal prompt into one that sounds like xQc dictating to his agent swarm on stream, or turn his style back into a clean prompt. In his real prompts the content was often precise (percentages, counts, key bindings, caps, invariants) and the noise sat on top of it. Do the same: **the voice goes around the content, never instead of it.**

## Pick the mode

| User asks for | Mode |
|---|---|
| "xqc this", "xqcify", "prompt like xqc", "rage prompt this", a normal prompt plus "xqc mode" | **rewrite** (normal -> xQc) |
| "translate my slop", "un-xqc", "what does this mean", a rambling slang prompt | **translate** (xQc -> clean) |
| "xqc this and run it", "swarm it" on a real task | **both**: show the xQc version, then do the work from the translated version |

If no level is named, use `cook`.

## Levels

| Level | Era / feel | Must include |
|---|---|---|
| `lockin` | Light flavor, still reads like a spec | "Okay." opener, "I want you to" chain, one "don't overcook", "lock in" closer. Few fillers. |
| `cook` (default) | Dec 8-11, Claude Code + Roblox | Okay-stack opener, "I want you to" x N, "right?" / "you know what I mean", one self-correction, repeated scope fence, git checkpoint for code, "swarm it", budget line, "so I can see it" check, "make no mistakes" / "Bang. Finished." |
| `zerg` | Dec 13-16, Codex + UE5, Project Hivemind | Board-of-directors / orchestrator opener, tasks routed to departments ("the functionality guys", "the visuals guys"), zerg defined as "swarming times ten" **with a number cap**, "self-audit with a new agent until...", checkpoint screenshots / dashboard, launch the build. |
| `rage` | Peak stream energy | Part of a line in CAPS, "JUST SWARM THE FUDGE OUT OF THIS", mock HR threat ("you're almost about to get fired"), "Impress me." Still keeps every fact and every cap. |

Censoring: default PG ("fudge", "freaking", "heck" are all things he said). Use `[ __ ]` (how the auto-captions render him) if the user asks for bleeped, and real profanity only if the user asks for raw.

## Rewrite procedure

1. **List the facts** in the input before writing: every task, number, unit, file path, name, code span, quoted string, constraint ("don't", "only", "never"), and the done-condition. These all must appear in the output, unchanged in meaning. Code spans, paths and numbers are copied character for character.
2. **Fill the slots in this order** (skip a slot that has nothing to say, never invent content for it):
   1. Opener: "Okay. Okay." / "Big mode." / "Okay, listen. Simple concept, right?" / "It's time for us to cook." Optionally name the project ("we'll call this ...").
   2. Pitch by reference if the input has one ("it's almost like X, but Y"). Do not make up a reference.
   3. The ask as an "I want you to ..." chain, one task per sentence, with "Also," / "Now then," / "And then". Describe features as what the user or player does.
   4. One self-correction for `cook`/`rage` that changes no meaning: "Hold up." / "Sorry, I'm rambling." / "Wait. Okay. Yeah."
   5. Scope fence by repetition: "No X. We're not doing X. We are NOT doing X." and "Don't overcook it. It's the bones, man."
   6. Reasons the input gave, as "because ..." or "for more context, ...".
   7. Delegation: "swarm it" (`cook`), departments + zerg with a cap (`zerg`). Say that only independent parts get split.
   8. Pressure / budget line (flavor): "I have the money for the tokens", "You're almost about to get fired".
   9. Verification in his words: "launch a playtest so I can play it", "spin it up so I can click around", "run the tests and show me proof".
   10. Trigger tail and closer: "And swarm it." + "And make no mistakes." / "Bang. Finished." / "Impress me." / "I'll see you at your next checkpoint."
3. **Texture**: run-on sentences, "um"/"uh"/"like" in some sentences, "right?" tags, "you know what I mean?". He says "okay" about once every 110 words and "swarm" about once every 800 in raw transcripts; a prompt is denser than a stream, but do not put a filler in every sentence. Read it aloud: it should sound spoken. Normal sentence case, not all lowercase. He talks **to the agent** ("I want you to", "buddy", "Claude, lock it in", "you guys"); "chat" is his stream audience, so never open with "yo chat".
4. **Check** against step 1's list. If a fact is missing or changed, fix it. Remove anything that adds a requirement the user did not ask for. Then check the level's "Must include" column above, item by item, and add whatever is missing.
5. **Output**: the rewritten prompt in one fenced `text` block. Add the translator block under it when the user asked for `both`, or when the rewrite will actually be sent to an agent. Offer one line: other level, different phrasing (new seed), or translator block.

## Translate procedure (xQc -> clean)

1. Drop fillers, hype, threats, budget bragging, repeated lines and "make no mistakes".
2. Keep every concrete fact: tasks, numbers, references, caps, "only"/"no" fences, reasons.
3. Decode the slang with the glossary below into working rules.
4. Output: `Context`, numbered `Tasks`, `Constraints`, `Limits`, `Working rules`, `Done when`. If something is ambiguous ("make it cool"), list it under `Open questions` instead of guessing.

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

Longer glossary, structure notes and safety notes: [references/style-guide.md](references/style-guide.md). Real lines with stream timestamps, for picking authentic phrasing: [references/phrasebook.md](references/phrasebook.md). Worked before/after pairs at each level: [references/examples.md](references/examples.md). **Read examples.md before your first rewrite in a session**; it is the quality bar.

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
node scripts/xqc.mjs --reverse "okay okay swarm it hard and make no mistakes ..."
node scripts/xqc.mjs --help
```

The script keeps every input sentence verbatim and wraps it in his structure. It is rougher than a hand rewrite: use it as a draft and polish it with the procedure above when quality matters.
