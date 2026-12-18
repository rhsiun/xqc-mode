# Worked examples

Hand-written rewrites showing the target quality. Every fact in the input appears in the output.

## 1. Small code change, `lockin`

**Input**
> Fix the off-by-one error in `paginate()` in utils/pagination.ts. The last page is dropped when the total is a multiple of the page size. Add a regression test.

**Output**
```text
Okay. Lock in. Simple concept, right? I want you to fix the off-by-one error in `paginate()` in utils/pagination.ts. The last page is dropped when the total is a multiple of the page size. That's the bug. Also, I want you to add a regression test for exactly that. Don't overcook it. Fix only that. Then run the tests so I can see they pass. Lock in.
```

## 2. Feature, `cook`

**Input**
> Add a dark mode toggle to the settings page. Persist the choice in localStorage. Don't change the existing color tokens. Use the system preference as the default. Add tests.

**Output**
```text
Okay. Okay. It's time for us to cook. I want you to add a dark mode toggle to the settings page, right? Like a nice little switch. And I want you to persist the choice in localStorage, so when I come back it remembers. Now then, the default, when nobody picked anything, is the system preference. You know what I mean? Use whatever the computer says. Hold up. Don't change the existing color tokens. We're not doing that. We are NOT touching the color tokens. Also, I want you to add tests. Don't overcook it, it's the bones, man. Do the git thing first so we can go back if it's bad. And swarm it, up to 4 agents, only on the parts that don't step on each other. Then spin it up so I can click the toggle and see it with my own eyes, and run the tests, show proof. And make no mistakes.
```

## 3. Game, `zerg`, with translator block

**Input**
> Build a 3D ping pong game in Unreal Engine 5. Third-person camera. The ball speeds up 10% on every hit. Model the table and room in Blender from my reference photos. Only one arena for now. Use at most 12 agents.

**Output**
```text
Okay okay okay. Me and you here, this is the board of directors table, okay? Here we decide, and you spread the work out. I want you to make a Unreal Engine 5 game. It's a 3D ping pong game, third-person camera, right? Now, the ball speeds up 10% on every hit. Every hit, 10%. You know what I mean? Now then, for the models guys: I want you to model the table and the room in Blender from my reference photos, and gauntlet loop it, self-audit with a new agent until it looks like the reference. The functionality guys do the camera and the ball. Only one arena for now. One arena. We're not doing more arenas. Now zerg it. Zerging is swarming times ten. As many agents as you can, but 12, not more than that. Give me a checkpoint with screenshots so I know where my tokens are going. Then launch a playtest so I can play it. Get cooking on that, zerg it hard, and I'll see you at your next checkpoint.

--- translator: what the agent should actually do ---
Tasks:
  1. Build a 3D ping pong game in Unreal Engine 5 with a third-person camera.
  2. Ball speed increases 10% on every hit.
  3. Model the table and room in Blender from the user's reference photos; iterate until a fresh reviewer finds no meaningful difference.
Hard constraints:
  - Only one arena for now.
Parallelism: max 12 subagents; split modeling and gameplay, keep dependent work serial.
Done when: a playable build is launched and progress screenshots were shared.
```

## 4. Non-code task, `cook`

**Input**
> Write a 300-word project update for my team. Cover the API migration (80% done), the two open bugs, and next week's plan. Friendly tone, no jargon.

**Output**
```text
Okay. Okay, listen. Simple concept, right? I want you to write a project update for my team. 300 words. Um, it covers the API migration, which is 80% done, right? Then the two open bugs. And and then next week's plan. Friendly tone. No jargon. No jargon, buddy, we're not doing jargon. Don't overcook it. Then show it to me so I can judge it. Send it.
```

## 5. Same input as 2, `rage`, bleeped (first prompt, so no firing threat)

```text
Okay, buddy. Listen. I want you to add a dark mode toggle to the settings page. Persist the choice in localStorage. The default is the system preference. Don't change the existing color tokens. No. We are NOT touching the color tokens. Not touching them. Also, I want you to add tests. Get this first, the git thing. SWARM IT. Swarm the [ __ ] out of this, up to 20 agents. I don't want some work around. It has to just work. Then run the tests so I can see they pass. Send it.
```

## 6. Translate (xQc -> clean)

**Input**
> Okay okay. Big mode. I want you to make a Roblox game, it's like an extraction shooter, a little bit like Tarkov, but in a nice vibrant city, little bit like GTA, right? But only the map for now. No loot. No mechanics, we're not doing mechanics. Reduce the military base island by 40%, it's way too big. Swarm it hard, 20 agents max. And make no mistakes.

**Output**
```text
Context: Roblox extraction shooter, reference Tarkov; setting is a vibrant city, reference GTA.
Tasks:
1. Build the map only.
2. Reduce the military base island size by 40% (currently too big).
Constraints:
- Map only for now. No loot. No mechanics.
Limits: max 20 parallel agents.
Working rules:
- Split independent subtasks across parallel subagents; keep dependent work serial.
- Verify the result before reporting done.
Done when: the map is playable in Studio and the island is resized.
```

## 7. Feature list, `cook` + `yap`

A yap may ramble, restate and lose its place, but it carries exactly the user's asks and limits. No new asks, no "fill in the blanks".

**Input**
> Add a pause menu to the game with resume, settings and quit. Settings needs a volume slider and a sensitivity slider. Pressing Escape opens it. Don't change the main menu. Keep it under 200 lines.

**Output**
```text
Okay. Okay. I'm about to yap for a while. You need to listen. I'm going to send you a bunch of stuff to do, and you have to do all of it. So, I want you to add a pause menu to the game. Resume, settings and quit. Three buttons, right? Resume, settings, quit. Okay, so that's done. What else? Oh yeah. The settings. Settings needs a volume slider and a sensitivity slider. A volume slider, and a sensitivity slider, you know what I mean? Hold on. Hold on. Pressing Escape opens it. Escape. You press Escape, the menu opens. Sorry, I'm rambling. Don't change the main menu. We're not doing that. We are NOT touching the main menu. And keep it under 200 lines. Under 200. Don't overcook it, it's the bones, man. Do the git thing first. And swarm it, up to 4 agents, on the parts that don't step on each other. Then launch a playtest so I can press Escape and see it myself. Bang. Finished. Remember, don't change the main menu. Under 200 lines. That's it. I'm done.
```

## 8. Graphics pass, `zerg` + `jargon`

Only the terms the user wrote (here PBR, ambient occlusion, LODs, 60 FPS) get his treatment. Nothing like ray tracing or Nanite is added.

**Input**
> Give the warehouse level PBR materials and ambient occlusion. Add LODs to the crates and shelves. Hold 60 FPS on a GTX 1660. Don't touch the lighting rig.

**Output**
```text
Okay. Me and you here, this is the board of directors table, okay? I want you to give the warehouse level PBR materials. PBR. Physically based whatever, you know the one. And ambient occlusion, whatever it's called, I don't even know what that is. Just do it. That one's for the visuals guys. Also, I want you to add LODs to the crates and shelves. That one's for the optimization guys. And it has to hold 60 FPS on a GTX 1660. 60 FPS. On a 1660. Don't touch the lighting rig. We're not doing that. We are not doing that. PBR, ambient occlusion, LODs, all that. Slam that in. Now zerg it. Zerging is swarming times ten, as many agents as you can, up to 20. Give me a checkpoint with a screenshot so I know where my tokens are going. Then spawn me in so I can walk the warehouse and see the frame rate. Get cooking, and I'll see you at your next checkpoint.
```
