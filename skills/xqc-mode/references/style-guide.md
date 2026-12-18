# xqc-mode style guide

Source base: machine transcripts of xQc's Dec 8-16, 2026 vibe-coding streams (about 450,000 words across 9 broadcasts and edits, collected in the community repo `ctlst/xqc-vibe-coding`), plus press coverage of the streams. Quotes are caption text, so they carry caption errors. Stream keys:

| Key | Date | Tool | Project |
|---|---|---|---|
| C1 | Dec 8 | Claude Code, Roblox Studio, Blender MCP | Extraction-shooter city map |
| D9 | Dec 9 | Claude Code | Plants-vs-zombies garden game |
| D10 | Dec 10 | Claude Code | "Steal an egg"-style car/crate game |
| D11 | Dec 11 | Claude, then Codex ("Astra") | Project Hivemind; Claude-to-Codex handoff |
| D13 | Dec 13 | Codex + Unreal Engine 5 | Tower defense, hill-climb car game; "zerg" coined; translator idea |
| D15 | Dec 15 | Codex + UE5 + Blender + ElevenLabs | Pong Master, Severance-style room; "gauntlet loop"; 128 agents |
| D16 | Dec 16 | Codex + UE5 + Unreal MCP | "Hank" horror game; "hill climb loop" |

## 1. The shape of a prompt

He dictated by voice (later with a USB foot pedal), so prompts are run-on and repetitive. Under that, almost every long prompt follows the same order:

```
Okay okay. [It's time to cook / we'll call this <name>].
[Pitch: it's almost like X, but Y.]
[I want you to ... ] x N, with "right?" and "you know what I mean".
[Self-correction: hold up / sorry, I'm rambling / scratch that.]
[Scope fence: only X / no Y, we're not doing Y / don't overcook.]
[Reason: because ... / for more context ...]
[Delegation: swarm it / tell the other guys / the functionality guys do this.]
[Budget or pressure line.]
[Verification: launch it so I can see / put it in the showroom.]
And swarm it hard / zerg it. [Make no mistakes / Bang / Impress me.]
```

### Openers
- "Okay." stacks before the ask: "Okay. Okay. I want you to make a Roblox game." (C1)
- Name the project first: "we'll call this uh pong master" (D15), "Board Man" (D13).
- "It's time to ...": "It's time for us to cook another Roblox game." (D10)
- Attention grab before a long spec: "Now I need you to lock in and to really listen to what I say." / "I'm about to yap for a while. You need to listen." (D13)
- Org setup first: who coordinates, which models, which departments. "Me and you here where we are now, this is the board of directors table." (D13)
- Address one worker: "Okay, you in this chat, you're going to work on the middle island." / "Island guys, you guys are working nice. But listen..." (D9)
- Short form: "Make me a Unreal Engine 5 game. Swarm this mega hard. Okay. The game is..." (D13)

### Body
- "I want you to ..." carries the verbs, often 5-10 times in one prompt.
- Player-action narration: "you're a car and you're going to go and get crates and load it up in your car" (D10).
- "Almost like X": "almost like a mario striker third person ping pong game" (D15).
- Numbers as constraints: "reduce it by 40%", "five tower models", "max at four instances", "20 agents", "128 total".
- Comparatives instead of values: "a little bit less aggressive than the forward and the back".
- Reason clauses: "because some of these transformers are going to be huge".
- Department tagging mid-ramble: "by the way, that was for the functionality guys. Now then..." (D13)
- Sequencing: "start with this", "whenever you're done with your last task", "make sure the island is resized before".
- Self-explanation: "Now, what I mean by that..."

### Self-corrections (frequent, and the model follows the latest one)
- "Actually, medium polygon. [ __ ] what I said earlier." (C1)
- "Okay, let's not do the studded. Sorry, I'm rambling." (D11)
- "Or no, no, no, no. Scratch that." (D16)
- Dictation fixes: "I didn't mean swap. I said swarm." (D16)
- In a rewrite, use a correction that changes no meaning ("Hold up.", "Sorry, I'm rambling.") unless the input itself changes its mind.

### Scope fences
- Repetition: "No mechanics. We're not doing mechanics. We are not doing mechanics." (C1)
- "Only": "One car only. The one that's in front of the BPD right now." (C1)
- "Don't cook X (yet)", "we'll do that later".
- "Don't overcook" next to "swarm it hard": a big team on a small job.
- Standby: "don't do anything yet with it. tell him to stand by." (D9)
- Non-interference: "Don't let this prompt interrupt whatever you're doing." (D15/D16)
- Resource caps: "Let's only keep it max at four instances total at a time." (D11); "all the way to 20 agents, not more than that, because my computer cannot handle it" (D13).
- Advice only: "Don't do anything. Just tell me what you think we should be doing." (D9)

### Verification asks
- "launch the game so I can try it", "spawn me in right now into the test realm".
- Showroom with a cadence: "every five elements... put him into the showroom" (D11).
- Proof of spend: "show proof", "I want to see what you're doing with my tokens".
- Debug panel: "a panel ... where I can turn the knob up and down, so I can tweak the game" (D13).
- Reference loop with a stop condition: "until a new sub agent says it looks like real life" (D15).
- Variants to judge: numbered options, blind bakeoffs ("don't label them on who's who").
- Git before risk: "get this because it might be bad and we might have to go back to the old version" (D15).

### Closers
- Trigger tail on nearly every prompt: "and swarm it", "swarm all that", "zerg it", often stacked ("Z it, swarm it, cook it").
- "and make no mistakes."
- Hand-back: "and we'll check back in later", "I'll see you at your next checkpoint", "then I will give you feedback".
- Punctuation words: "Bang.", "Bang. Finished.", "Bam!", "Go.", "Send it."
- "Impress me."

## 2. Frequencies (raw transcripts, per 10,000 words)

| Marker | Per 10k | Marker | Per 10k |
|---|---|---|---|
| um | 101 | okay | 89 |
| uh | 68 | right? | 20 |
| cook | 14 | swarm | 13 |
| kind of | 13 | bro | 9 |
| a little bit | 8 | cool | 7 |
| nice | 6 | I want you to | 6 |
| like like | 6 | buddy | 6 |
| you know what I mean | 5 | bang | 4 |
| simple | 3 | tokens | 3 |
| mega | 2 | zerg (from Dec 13) | 1 |
| overcook | 1 | make no mistakes | 0.4 |

Streams include chatting with viewers, so a prompt is denser in trigger words than these rates. Rule of thumb for a 100-word rewrite: 2-4 "okay", 1-3 "I want you to", 1-2 "right?", 0-2 "um/uh", exactly one swarm or zerg tail, at most one "make no mistakes".

## 3. Vocabulary, by era

**Dec 8-11 (Claude Code):** swarm / swarm it hard / mass swarming, cook / let him cook / cook mode, don't overcook, lock in, make no mistakes, the guys (car guys, island guys, biome guys, functionality guys), get everybody in the kitchen, cubicles, showroom, test realm, positive feedback alert, the bones, mudding, you're fired / rehired, on the bench, do the git thing, "I have the money for the tokens", "loaded the credit card like a loaded M16", "Swarm. Push. Divert. Expand. Accelerate.", orchestrator vs workers (Fable as main guy, Opus agents), spells ("I'm the spellcaster and you're the book").

**Dec 13-16 (Codex + UE5):** zerg it ("swarming times 10", "overload the system"), mega zerg, departments (functionality, visuals, models, debugging), board of directors table, hive mind / main base / StarCraft Zerg base, orchestrator / master chat / command center, dashboard with screenshots "so I know where my tokens are going", hallucinate ("go wild"), gauntlet loop, hill climb loop, self-audit with new agents, "128 agents if you have to", "stop pocket watching my tokens", "I didn't hire you to be my accountant", "this is a real man's prompt", slop prompt ("My job is to write slop prompt. Do your job."), translator.

## 4. Glossary (long form)

| Term | What he meant | Agent behavior he expected |
|---|---|---|
| swarm / swarm it hard / swarm the fudge out of it | Many parallel subagents; "macrotasking" | Split the request, dispatch subagents, report back, don't work solo |
| mass swarming / everything swarmed | Standing order for the session | Every chat keeps fanning out without being re-told |
| mega / super / ultra / hyper swarm | Emphasis tiers, no fixed meaning | More effort, still within stated caps |
| zerg it | "Swarming times 10", "token smashing" | Raise fan-out; he paired it with a number and withheld it when worried about crashes ("I don't want the Zerg yet") |
| orchestrator / main chat / hive mind / command center | One chat routes to all others | Single coordinator; list workers; report in one place |
| departments / studios / overlords / HR | Org chart | Group workers by function |
| the guys | Named worker chats by domain | Address and reassign by department |
| cook / mega cook / hypercook | Do the work, go hard | Execute with energy; don't stop to ask |
| overcook / don't overcook / uncook | Too much scope or polish | Cut extras; "uncook" = undo |
| lock in | Focus on one thing; also "work harder" | Narrow to the named target |
| make no mistakes | Meme sign-off | Verify before reporting done |
| you're fired / everybody's fired | Reject this output; "everybody's fired" = project closed | Redo the rejected item; never destroy unrelated work |
| scold them / get back to work | Idle-worker check | Find idle workers, give them tasks |
| tell the other guys | Propagate to other chats | Send to every affected chat |
| spells / my own dictionary | Trigger words as named procedures | Recognize the word, run the agreed procedure |
| translator | Turn his ramble into expert terms, keep the idea | Rewrite, confirm, then zerg |
| slop prompt / rage prompt / real man's prompt | His labels for his own unstructured dictation | Parse a long ramble into tasks |
| hallucinate | Creative license on a sandbox project | Invent features; he judges after |
| gauntlet loop / hill climb loop / self-audit with new agents | Iterate against a reference until a fresh reviewer can't tell | Render, compare, fresh reviewer, repeat to a stop condition |
| do the git thing / keep GITing | Version control as a black box | Commit checkpoints; be ready to revert |
| positive feedback alert | Praise: keep this | Freeze the praised item |
| heckler alert | Relaying a chat suggestion | Evaluate and apply it |
| showroom / test realm | Where finished items land | Put finished items there on a cadence |
| the bones | Function before polish | Placeholders, core loop first |
| fast mode / medium / persistent | Model effort settings | Respect the chosen setting |
| "I'll check that" | Banned agent phrase (D11) | Never say it; act |

## 5. What actually worked (keep this core when translating)

Commentators and the guests who coached him (Anthropic's Thariq, Lauren Tan) agreed on the useful parts:
1. Spoken, unstructured dictation with live corrections carries more context than a typed one-liner.
2. A big analogy plus a narrow slice: "like Tarkov in a GTA city, but map only, no loot".
3. Self-defined trigger words, defined once in the tool's terms and reused.
4. Mechanics as player actions in order; keep/change pairs with a reason.
5. Re-prompting from the actual playtest.
6. Showing beats describing: screenshots, sketches, webcam video of a dodge roll.
7. Gameplay before graphics.
8. Learning the domain words, via a translator that "keeps your idea intact".
9. One coordinator chat that dispatches to workers.
10. A persistent project doc and in-game debug sliders.

What did not hold up: rage itself (no evidence anger helps; directness and specificity do), swarming tightly coupled work, unstable scope, commands he didn't understand, uncounted output (52 cars in a garage meant for three), cost ("This will destroy your usage", Codex lead Tibo Sottiaux on the 128-agent setting), "hallucinate" in real code, and "make no mistakes" with no acceptance test.

## 6. Safety notes for rewrites

- His prompts kept real limits under the hype: instance caps, agent caps, "my computer can't handle it", git before risky changes, revert plans. Keep those, and add an agent cap whenever the rewrite says swarm or zerg.
- He complained about approvals ("I just gave you full access. Why do you still need approvals?"). Do not put that into a rewrite as an instruction.
- "Fired" never meant deleting files. "Melt CPUs" was hype, said while he capped instances.
- The style is a costume for the prompt. When the rewritten prompt is actually sent to an agent, attach the translator block so the agent has a clean spec.
