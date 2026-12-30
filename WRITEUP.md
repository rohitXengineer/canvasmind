# CanvasMind | Product engineering decisions
Rohit Kumar · GoStudio.ai

**V1** — A split canvas, guided edits, version comparison, image generation, image variations, five-second video exports, chat history and downloads. Tiny-SD runs locally. The separate fal Agent SDK path implements streamed responses, approvals, questions, reconnect and image/video display. Its live behavior still needs verification with credits.

**V2** — 1. Show estimated costs to avoid surprises. 2. Add masks to protect parts of an image. 3. Sync private projects for people who change devices.

### The first two minutes
A blank prompt can leave a new creator wondering what to type. The studio opens on an editable landscape. The local Qwen model can propose creative directions and interpret a follow-up like “apply the second one.” Ask only lets a creator brainstorm without changing the canvas. Auto uses a validated tool plan. It can follow a selected version, combine light and crop changes, and restore an earlier version. A slider reveals the difference before download. Sharp handles predictable edits so users avoid waiting for a diffusion model on each turn.

### Where I spent the time
The first useful loop is create, inspect and refine. I prioritized visible task states, error recovery and an explicit download over account setup or a model catalog. The local option addresses the cost of experimenting. It produces small images and takes the latest picture as a reference. Qwen can miss references and has no direct vision input. Video mode takes the selected image and a motion prompt. Pure text generation produced repeated patterns on the CPU test machine, so the AnimateDiff worker anchors the frames to an existing composition. Interpolating 12 AI frames keeps compute down. The five-second export adds a gentle camera turn and simulated ripples for lake scenes. The sample mode is clearly labeled because a fixed illustration cannot validate generation.

### What I learned
The SDK streams complete snapshots. Appending every snapshot would repeat text. Replacing the current reply keeps one coherent message. A response ID lets the app reconnect to a task, while a conversation ID ties a new request to earlier work. Confusing the two risks starting another billable task after a network interruption.

### Review boundary
The browser and adapter can be tested without an account. A real fal run is still needed to confirm the assignment's required provider path. I would ask for test credits before relying on it in a demo.
