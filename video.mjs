import { resultPath } from "./local.mjs";
import { createInterface } from "node:readline";
import { randomUUID, randomInt } from "node:crypto";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import { spawn } from "node:child_process";
import ffmpeg from "@ffmpeg-installer/ffmpeg";

export const videoPath = /^\/results\/[a-f0-9-]{36}\.mp4$/;
export function byteRange(header, size) {
  if (!header) return [0, size - 1];
  const m = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
  return start <= end ? [start, end] : null;
}
export async function video(b, send) {
  if (b.file)
    return {
      phase: "finished",
      error:
        "Use the selected image. Remove the attachment before generating motion.",
    };
  const seed = Number(process.env.VIDEO_SEED || randomInt(1, 2147483647));
  await mkdir("results", { recursive: true });
  const path = "results/" + randomUUID() + ".mp4";
  const tmp = path + ".partial.mp4";
  try {
    const weights = await stat(
      "models/video/animatediff_lightning_2step_diffusers.safetensors",
    ).catch(() => null);
    if (weights?.size !== 907702248)
      return {
        phase: "finished",
        error:
          "Video weights are missing. Run npm run video-model and try again.",
      };
    const worker = spawn(
      process.env.PYTHON || "python",
      ["video.py", tmp, ffmpeg.path],
      { stdio: ["pipe", "pipe", "inherit"] },
    );
    createInterface({ input: worker.stdout }).on("line", (phase) =>
      send({ phase }),
    );
    await new Promise((resolve, reject) => {
      worker.on("error", reject);
      worker.stdin.on("error", reject);
      worker.on("close", (code) =>
        code === 0 ? resolve() : reject(Error("Video worker exit " + code)),
      );
      worker.stdin.end(
        JSON.stringify({
          text: b.text,
          seed,
          image: resultPath.test(b.previous)
            ? b.previous.slice(1)
            : "example.png",
        }),
      );
    });
    await rename(tmp, path);
    return {
      phase: "finished",
      text: "Your five-second clip is ready. It loops in the player.",
      tools: "AnimateDiff-Lightning · 24 fps · 720 × 720",
      seed,
      media: [{ type: "video", url: "/" + path }],
    };
  } catch (error) {
    console.error(error.message);
    return {
      phase: "finished",
      error:
        "Video generation stopped. Check Python dependencies, available memory and terminal output.",
    };
  } finally {
    await rm(tmp, { force: true });
  }
}
