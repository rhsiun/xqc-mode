# Worked examples

Hand-written rewrites showing the target quality. Every fact in the input appears in the output.

## 1. Small code change, `lockin`

**Input**
> Fix the off-by-one error in `paginate()` in utils/pagination.ts. The last page is dropped when the total is a multiple of the page size. Add a regression test.

**Output**
```text
Okay. Lock in. Simple concept, right? I want you to fix the off-by-one error in `paginate()` in utils/pagination.ts. The last page is dropped when the total is a multiple of the page size. That's the bug. Also, I want you to add a regression test for exactly that. Don't overcook it. Fix only that. Then run the tests and show me they pass. Lock in.
```

## 2. Feature, `cook`

**Input**
> Add a dark mode toggle to the settings page. Persist the choice in localStorage. Don't change the existing color tokens. Use the system preference as the default. Add tests.

**Output**
```text
Okay. Okay. It's time for us to cook. I want you to add a dark mode toggle to the settings page, right? Like a nice little switch. And I want you to persist the choice in localStorage, so when I come back it remembers. Now then, the default, when nobody picked anything, is the system preference. You know what I mean? Use whatever the computer says. Hold up. Don't change the existing color tokens. We're not doing that. We are NOT touching the color tokens. Also, I want you to add tests. Don't overcook it, it's the bones, man. Do the git thing first so we can go back if it's bad. And swarm it, up to 4 agents, only on the parts that don't step on each other. Then spin it up so I can click the toggle and see it with my own eyes, and run the tests and show me proof. And make no mistakes.
```

## 3. Game, `zerg`, with translator block

**Input**
> Build a 3D ping pong game in Unreal Engine 5. Third-person camera. The ball speeds up 10% on every hit. Model the table and room in Blender from my reference photos. Only one arena for now. Use at most 12 agents.

**Output**
```text
Okay, we'll call this Pong Master. Okay okay okay. Me and you here, this is the board of directors table, okay? Here we decide, and you spread the work out. I want you to make a Unreal Engine 5 game. It's a 3D ping pong game, third-person camera, right? Now, the ball speeds up 10% on every hit. Every hit, 10%. You know what I mean? Now then, for the models guys: I want you to model the table and the room in Blender from my reference photos, and gauntlet loop it, self-audit with a new agent until it looks like the reference. The functionality guys do the camera and the ball. Only one arena for now. One arena. We're not doing more arenas. Now zerg it. Zerging is swarming times ten. But 12 agents, not more than that. Give me a checkpoint with screenshots so I know where my tokens are going. Then launch a playtest so I can play it. Get cooking on that, zerg it hard, and I'll see you at your next checkpoint.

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
Okay. Okay, listen. Simple concept, right? I want you to write a project update for my team. 300 words. Not more, not some presentation for Microsoft. Um, it covers the API migration, which is 80% done, right? Then the two open bugs. And then next week's plan. Friendly tone. No jargon. No jargon, buddy, we're not doing jargon. Don't overcook it. And when you're done, show me the result so I can judge it. Bang. Finished.
```

## 5. Same input as 2, `rage`, bleeped

```text
Okay. Buddy. Listen to me. I want you to add a dark mode toggle TO THE SETTINGS PAGE, RIGHT NOW. Persist the choice in localStorage. The default is the system preference. Don't change the existing color tokens. I ALREADY TOLD YOU. Don't touch the color tokens. Also add tests. Do the git thing first. JUST SWARM THE [ __ ] OUT OF THIS, 4 agents max, AND STOP WASTING MY TIME. You're almost about to get fired, so be careful. Run the tests and show me proof. Impress me.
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
