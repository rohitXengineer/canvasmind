import { createInterface } from "node:readline";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
export const resultPath = /^\/results\/[0-9a-f-]{36}\.png$/;
export async function generate(b, send) {
  await mkdir("results", { recursive: true });
  const path = "results/" + randomUUID() + ".png";
  const proc = spawn(process.env.PYTHON || "python", ["generate.py", path], {
    stdio: ["pipe", "pipe", "inherit"],
  });
  createInterface({ input: proc.stdout }).on("line", (phase) =>
    send({ phase }),
  );
  await new Promise((resolve, reject) => {
    proc.once("error", reject);
    proc.once("close", (code) =>
      code === 0 ? resolve() : reject(Error("Local generation failed")),
    );
    proc.stdin.on("error", reject);
    proc.stdin.end(
      JSON.stringify({
        text: b.text,
        example: b.previous === "/example.png",
        file: b.file,
        previous: resultPath.test(b.previous)
          ? b.previous.split("/").pop()
          : undefined,
      }),
    );
  });
  return {
    phase: "finished",
    media: [{ url: "/" + path, type: "image" }],
    text: "Your image is ready. Select a version to refine it.",
  };
}
