# CanvasMind | Product decisions
Rohit Kumar · Product Engineering Intern

**V1** — A login-protected image studio with Agent prompt refinement, single-image generation, targeted edits and selectable versions in the current tab.

**V2**, in priority order

1. Recover unfinished jobs after refresh so a lost connection does not lead to duplicate requests.
2. Add masks so creators can protect details such as product labels.
3. Sync saved projects privately so reviewers can resume on another device.

## Who I built for
Imagine a seller comparing two glaze colors for a product listing. A fresh generation can change the light and framing along with the color. Selecting the original image as the source for an edit makes it much easier to judge the change.

## Why the workflow works this way
A first-time user can compare two saved outputs before spending any credits. They can develop a brief with the fal Agent SDK, inspect the proposed prompt and explicitly start generation. FLUX Schnell produces the first image. The Google editing endpoint receives the selected image and the requested change. A new version leaves the original available for comparison.

I kept the hosted experience image-only and limited the queue to two approved endpoints. The model choice stays on the server. The local experiments with Qwen and video remain separate. This keeps installation and video compute out of the review flow.

## What I learned
Testing a blue ceramic cup and a sage-green edit showed that a useful comparison needs stable shadows and framing. Both results were 1024 × 1024. The edit preserved the composition well, although the color change also affected the highlights. Separating the planning step from the generation request makes it clear when a user is about to use credits. The per-instance request limit is a prototype safeguard. A shared quota would be essential before opening this to more users.
