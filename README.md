# CanvasMind • Rohit Kumar

**V1** — [Open the review studio](https://canvasmind-rohit-review.litheravioli512.chatgpt.site) · [Walkthrough](demo/Studio.mp4) · [One-page write-up](WRITEUP.md)

Sign in with the reviewer credentials supplied by email. Select **Refine prompt with Agent** for help, or choose **Generate image**, enter a brief and press **Send**. Edit the result with a follow-up such as “Make the cup sage green.” Choose V1 or V2 to compare. Original and Edit show saved examples without using credits.

The hosted build uses the fal Agent SDK for prompt planning. Media calls go through the fal client queue with server-selected endpoints. Verified outputs from the live API are [FLUX Schnell](demo/cobalt.jpg) and [Nano Banana 2.1 edit](demo/sage.jpg). The hosted review is image-only. The older local desktop prototype below also supports offline tools, video and a separate experimental streaming mode.

**V2**, in order

1. Show estimated cost before paid generation so creators can set a budget.
2. Add masks so creators can change a region without changing the rest.
3. Add private synced history so users can switch devices without losing work.

## Hosted build

Use Node 24 and run `npm ci`, `npm test`, then `npm install --no-save esbuild` and `PATH="$PWD/node_modules/.bin:$PATH" bash hosted/build.sh`. Serve dist/server/index.js as a Worker ES module. Set FAL_KEY and REVIEW_PASSWORD as encrypted server bindings. The reviewer ID is reviewer. Never expose these bindings to the browser. Sessions last one hour. fal requests are disabled after 6 January 2027 IST. Limits are per Worker instance. The walkthrough uses saved live outputs for the media comparison.

## Optional local image-to-video quick start

On a 64-bit Windows PC with Node 24 and Python 3.12 installed, extract the archive and double-click **Video-Windows.cmd**. Keep the terminal open. Open http://127.0.0.1:3000 and click **Animate this landscape**. Edit the suggested prompt, or type your own and choose **Video** in the mode selector. Press Send.

The video launcher installs the CPU version of PyTorch, the Python dependencies, FFmpeg via npm and about 3.04 GB of video model files. It works independently of the chat model. Run npm run model once for Auto and Ask only. A first installation needs internet access, several GB of free disk and time. No account, API key or subscription is used for local inference.

For a manual install on Linux, use the following from the project folder.

~~~sh
npm ci
npm run video-model
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install torch==2.7.1 --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r requirements.txt
npm start
~~~

The model downloader pins revisions and verifies SHA-256 digests. If interrupted, rerun the command to reuse completed files. The source archive excludes model weights and node_modules. See the model cards and license terms for [Stable Diffusion v1.5](https://huggingface.co/stable-diffusion-v1-5/stable-diffusion-v1-5) and [AnimateDiff-Lightning](https://huggingface.co/ByteDance/AnimateDiff-Lightning).

Select a source thumbnail and describe its motion. AnimateDiff-Lightning with SD 1.5 generates 12 keyframes at 320 × 320. The renderer smooths changes over time, restores detail from the source and interpolates motion with a gentle camera turn. Prompts containing lake, pond or ripples enable a wave simulation for scenes with water below the midpoint. Other foreground objects may distort. The silent five-second output is enhanced to 720 × 720 at 24 fps. Subject motion can be subtle. CPU inference can take minutes. Video needs an existing canvas image. Direct attachments and standalone text-to-video are unsupported.

## Local chat quick start

Install Node.js 24 (64-bit). Extract the ZIP to a new folder. On Windows, double-click **Chat-Windows.cmd**. Alternatively run the following from the extracted folder on Windows or Linux.

~~~sh
npm ci
npm run model
npm start
~~~

Open http://127.0.0.1:3000. Keep the terminal open. The first installation downloads dependencies and a 1.12 GB [Qwen2.5 1.5B Instruct Q4_K_M model](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) from the official repository. The downloader checks the SHA-256 digest before use. Subsequent chat and Sharp edits work locally without a key. The archive excludes weights and dependencies. The native CPU runtime requires a supported node-llama-cpp binary.

## Optional full setup on Windows for new image generation

Install Node.js 24 and Python 3.12 (64-bit). Extract the ZIP, open the folder in PowerShell and run these commands. No key, payment card or environment variables required.

For automatic setup, double-click Start-Windows.cmd instead of typing the commands below. The script installs dependencies locally and starts the free server. Keep its window open.

~~~powershell
npm ci
npm run model
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install torch==2.7.1 --index-url https://download.pytorch.org/whl/cpu
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:PYTHON = "$PWD\.venv\Scripts\python.exe"
npm start
~~~

On Linux with Python 3.12 use npm ci, npm run model, python3 -m venv .venv and source .venv/bin/activate. Run the same two pip commands with python in place of the Windows executable, then npm start.

Open http://127.0.0.1:3000 and try **Give it a cinematic look**, then send. The first generation downloads roughly 1.1 GB of [model weights](https://huggingface.co/segmind/tiny-sd) in addition to the Python dependencies. Allow several GB of disk space. CPU inference can be slow. Subsequent requests reuse cached files but reload the model. For offline weights set TINY_SD_PATH to a local Diffusers snapshot directory. PYTHON defaults to python. PORT defaults to 3000.

### Free walkthrough

1. In Auto, ask for two color moods for a poster. Give the poster a unique name and ask the assistant to hold off on editing.
2. Ask it to apply one of the looks by number. Inspect the tool receipt below the reply and use Compare. The slider compares the edited version with its source when available.
3. Select **Ask only** to recall the name and suggest a tagline without changing the canvas.
4. For a fresh scene, install the Python components, switch to Auto and ask for a new landscape. Image synthesis may be slow on CPU.

### How it works

The local language model sees the current message, a short text description of the selected version and up to six recent turns from the same browser chat. Prior messages and replies are trimmed to 180 and 200 characters respectively. The current request uses up to 600 characters. It does not see image pixels. In Ask only the server streams text and skips all image actions. In Auto the model emits a structured plan. The server validates permitted operations, resolves version IDs against the current chat, and routes edits to Sharp or generation to Tiny-SD. There is no keyword fallback. The model can misunderstand references or choose a poor edit. Use Ask only for advice, and select a thumbnail to revert. Video mode sends the prompt directly to AnimateDiff. Auto can also request this tool when Qwen is installed.

## Other modes

- npm run sample after npm ci previews the UI using a fixed SVG. No Python or model download.
- npm test checks the adapter and validation without loading weights. Run node smoke.mjs after model setup to inspect a multi-turn model run.
- npm run fal is opt-in and can spend credits. Only with authorized credits, copy .env.example to .env and set FAL_KEY privately on the server. Never commit credentials. Restart in fal mode and verify the Live badge, then test one image, a follow-up, a question and a video if budget permits. Check fal activity before retrying an interrupted job. See [SDK quickstart](https://fal.ai/docs/documentation/agent/sdk/quickstart).

## Design and boundaries

Vanilla browser JavaScript → Node HTTP server → Sharp for quick edits, a local Python subprocess or @fal-ai/client. The server sends one JSON update per line. The browser replaces each snapshot and keeps conversations separately by mode in localStorage. Results persist under results/ until manually removed. Clearing chat history does not delete those files or remote data. In fal mode requests and uploads go to fal and returned links can expire. Download results you want to keep. Use only trusted, non-sensitive files. This is a loopback-only, single-user prototype with no content moderation layer. Do not expose the server publicly.

## Local CPU run
The starter landscape prompt produced this 384 × 384 image during a browser test. The 16 denoising steps took about 98 seconds on the test CPU, plus loading and decoding. Results vary with hardware and random seed.

![Tiny-SD mountain lake](example.png)

### Verified video example

[Five-second export](demo/Alpine-Drift.mp4) · [Original model clip](demo/Alpine-Lake.mp4) · [Product write-up](WRITEUP.md)

The earlier browser run used the starter landscape with VIDEO_SEED=1234. To reproduce the enhanced export from its saved frames, install the Python dependencies and system FFmpeg, then run `python render_example.py` from a clean checkout. The renderer and app tests were checked separately after the update.
