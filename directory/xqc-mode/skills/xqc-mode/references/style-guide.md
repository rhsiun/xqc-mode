# xqc-mode style guide

Source base: machine transcripts of xQc's Dec 8-17, 2026 vibe-coding streams (about 515,000 words across 10 broadcasts and edits, collected in the community repo `ctlst/xqc-vibe-coding`), plus press coverage of the streams. Quotes are caption text, so they carry caption errors. Stream keys:

| Key | Date | Tool | Project |
|---|---|---|---|
| C1 | Dec 8 | Claude Code, Roblox Studio, Blender MCP | Extraction-shooter city map |
| D9 | Dec 9 | Claude Code | Plants-vs-zombies garden game |
| D10 | Dec 10 | Claude Code | "Steal an egg"-style car/crate game |
| D11 | Dec 11 | Claude, then Codex ("Astra") | Project Hivemind; Claude-to-Codex handoff |
| D13 | Dec 13 | Codex + Unreal Engine 5 | Tower defense, hill-climb car game; "zerg" coined; translator idea |
| D15 | Dec 15 | Codex + UE5 + Blender + ElevenLabs | Pong Master, Severance-style room; "gauntlet loop"; 128 agents |
| D16 | Dec 16 | Codex + UE5 + Unreal MCP | "Hank" horror game; "hill climb loop" |
| D17 | Dec 17 | Codex ("Astra") + UE5 MCP + Blender + Tripo/Meshy + ElevenLabs | Hank Act 1 one-shot ("pre-cook" checkpoint, then a "hyper prompt"); Fossil/Amber roguelite; Swarm Runner |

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

Dec 17 shifted the mix: per 10k words, "I want you to" rose to 23 (from 6), "okay" to 122 and "um" to 162, with "player" at 26 as prompts turned into screenplays; swarm stayed at about 13 and zerg at 1.6. Streams include chatting with viewers, so a prompt is denser in trigger words than these rates. Rule of thumb for a 100-word rewrite: 2-4 "okay", 1-3 "I want you to", 1-2 "right?", 0-2 "um/uh", exactly one swarm or zerg tail, at most one "make no mistakes".

## 3. Vocabulary, by era

**Dec 8-11 (Claude Code):** swarm / swarm it hard / mass swarming, cook / let him cook / cook mode, don't overcook, lock in, make no mistakes, the guys (car guys, island guys, biome guys, functionality guys), get everybody in the kitchen, cubicles, showroom, test realm, positive feedback alert, the bones, mudding, you're fired / rehired, on the bench, do the git thing, "I have the money for the tokens", "loaded the credit card like a loaded M16", "Swarm. Push. Divert. Expand. Accelerate.", orchestrator vs workers (Fable as main guy, Opus agents), spells ("I'm the spellcaster and you're the book").

**Dec 17 (Codex + UE5, one-shot day):** pre-cook / the cook / post-cook (a named git checkpoint, one giant "hyper prompt", the build after it), "we are going to attempt to one shot everything", run it in tandem ("If I give you prompts that aren't related... run it in tandem. Run everything!"), "We have the technology. We have the computer. We have the tokens. Do more.", human audit ("I am the human audit of your work. And you get an 8.5 out of 10."), vendor bakeoff ("whoever wins keeps my business"), R&D room (an in-game catalog of every asset), standard prompt / Bible ("Like a copy paste. Like a parameter. Like a Bible."), "I'm not a coder. Diagnose the problem. Fix the problem.", clanker, "do not come back until you have fruitful results", ultra loop, "think deep think", "I'm brute forcing the unbrute forceable". He now ranks the loops: "gauntlet looping is a previous it's not as advanced as a hill climb looping" (D17 00:57); the hill climb loop hires a new agent each round and scores against the reference.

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

## 7. Yap prompts (the long dictations)

He said it himself: "It's not an AI problem. It's a prompter problem. You need to be more open with your feelings and to really yap to the bot. Yeah, it costs more money, but if you talk more to the bot, it knows what you want." (D11 00:27). Every stream has several. Measured across all ten transcripts:

- **Length.** Short prompts are 3-40 words ("swan it hard zerg it send it", D15 03:19). Yaps are 150-1,100 words over 2-8 minutes, chained to several departments within ten minutes. The longest run to about 1,700-1,800 words over 15-20 minutes (the horror premise, D13 02:55; the anime heist, D15 07:11). Dec 17's "cook prompt" (03:06-03:44) was about 3,500 words and finished Act 1 in one go.
- **Announce, then attention.** "I'm about to yap for a while / You need to listen / I'm going to send you a bunch of stuff to do / You have to do all of it" (D13 11:19), "Okay, here's the premise. Okay, here's the premise." (D13 02:55), "here's what we're gonna do", "I'm going to walk you through a bunch of this stuff" (D11 01:29), "I'm having an epiphany. Something has come across my desk." (D9 04:05).
- **Many asks, no order.** 4-12 distinct asks joined by "also" (3-8 per yap), "and", "on another topic", "Okay." as a clause separator. He closes items out loud: "Okay, so that's done. What else?", "Boom. That's finished."
- **Repetition.** 2-7 restatements per yap: triples ("Also caves! Also caves! Also caves!", "Space it out" x3), the quality bar again and again ("Photorealism. Photorealistic. Photorealistic.", D15 08:16), swarm verbs stacked 2-4 times.
- **Corrections.** 1-3 per yap: "nope scratch that" (D13 01:52), "maybe 60 seconds... Yeah, 30 seconds better" (D11 02:59), "Sorry, VHS. Not VHS. CRT filter." (D16 02:43), "Forget what I just said" (C1 01:14).
- **Tangents.** Reference games and films (Mario Tennis, Geometry Dash, Warcraft 3, Granny, Hades, Severance, Hunter x Hunter), stories told as scenes with invented dialogue, design philosophy ("the whole point of the game..."), asides to chat ("Chat, what is it doing?", "Am I lagging?"), heckler relays, money talk, memory gaps ("I forgot what room... you choose", D17 01:16), remarks about his own length ("i've been yapping for a while... this is too long", D15 07:11).
- **Handing gaps back.** "Fill in the blanks on some of this" (D15 07:11), "come up with something" (D13 02:55), "I yapped to you for hours. Figure out what I want." (D13 06:32).
- **Dec 17 shape: the screenplay.** Third-person stage directions ("Player must return to workstation before Hank gets there") with exact cue-sheet numbers ("music number four kicks in at 40 volume", "dimmer by at least 60 percent", "1% chance").
- **Ending.** A stack of intensity verbs and a sign-off ("swarm it cook it audio it", "Z it, swarm it, cook it, and then I will give you feedback", "That's it. I'm done."), then 1-3 afterthoughts, often "Remember, ...", often with another closer.

**What went wrong**, and why the rewrite restates limits at the end: contradictions inside a yap were executed literally ("a different model" then "overcooked on the model", D16 03:44-03:55); a constraint buried mid-ramble was lost ("ambient songs with no percussion", then "Did I not say Percussion?", D17 06:21-06:48); broad yaps overbuilt ("This is overcooked. There's way too many things.", C1 01:26, and his own verdict: "my prompts are too broad... macro cooking is way way too crazy", C1 01:35); a story-heavy premise came back as a browser game instead of UE5 (D13 03:15). Yaps that worked were walkthroughs of a live build with concrete, located complaints (D9 05:10, "The three faults from the map walk are fixed").

**For the `yap` add-on:** announce the yap, chain the user's asks with "also" and between-ask beats, one or two content-free asides, a "like I said" restatement of the first ask, the fences repeated, the usual tail, then "Remember, <the first limit>" and a second closer. Never invent asks, tangents that add scope, or creative licence ("fill in the blanks", "hallucinate"): the user did not give it.

## 8. Jargon prompts (technical words)

Three registers, and only one of them was really his:
1. **Gamer and game-design terms, his own and correct:** iframes, stamina bar, AoE, cooldown, bleed, stun, pierce/lob damage, recoil (captioned "recall"), fire rate, scope, suspension, ragdoll, hitbox, Z-fighting (about 10 uses, D15-D16), "crescendo" for difficulty curves, motion matching (D17 09:54), V8/V10/V12.
2. **3D, rendering and pipeline terms, mostly borrowed:** from chat's TTS ("Heckler said to use Lumen and Nanitee. Um, for all of that, and I don't know what that is.", D13 03:21; "Optimize the LOD shit... I'm just reading the hecklers comments", D9 04:36), from guests, from the agent's own output ("frost rum culling what's that", D15 09:03), and from a pasted list or his own "visual prompting book" ("I saw a tweety the other day It had all the- all the terms for post-processing", D15 02:47; "this is my visual uh prompting uh book... 101 pages", D16 00:07). He read the list aloud once: "Specular occlusion, micro-shadowing, horizon-based occlusion, screen-space reflection, SSR, high-Z SSR, reflection probes..." (D15 08:21). After that he pointed back to it: "using all the visual things that I talked about earlier", "all previously discussed visual techniques" (D16 05:57, D17 03:43).
3. **Buzzword salads, said for hype:** "rtx path traced ray tracing audio echo location 3d audio spatial accuracy 8d audio" (D17 08:06), "dlss swarm super prompt this" (D15 03:29), "a closet culling... frostbomb culling l o d h l o d... i don't even know what i just said" (D17 04:42).

**Devices:** the "whatever" hedge ("use ray tracing use whatever", "parallax whatever"); asking what a term means and using it anyway ("Is this a real term?", D17 07:52; "Why do I have to give it A terms that they use at NASA", D17 05:16); synonym stacks ("fully inverse kinematics rigged skeleton, bone rigged armature", D17 01:02); misuse ("albedo" as the finish, D16 02:32; MetaHuman in Blender, D16 05:30); brand names as intensifiers ("dlss", "11 labs this"); "real life" as the target (24 mentions on D15-D16) with "one to one", "can't tell the difference", "like I'm right there"; reference games instead of terms; and plain sensory description when he had no word ("something that saturates the bottom layer of the headphone experience", D17 02:45).

**For the `jargon` add-on:** echo only the user's own technical terms, his way: hedge the first one ("X, whatever it's called. I don't even know what that is. Just do it."), stack two or more ("X, Y, Z, all that. Slam that in."), and when the user asks for realism, his realism line. With no terms, "There's a word for this and I don't know it. You know the terms." Never add a technique the user did not name: his own jargon came from lists he chose to paste, and a rewrite has no such list.

