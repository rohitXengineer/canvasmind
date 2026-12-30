import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
const name = "qwen2.5-1.5b-instruct-q4_k_m.gguf";
const path = "models/" + name;
const sha = "6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e";
async function valid(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex") === sha;
}
await mkdir("models", { recursive: true });
if (await valid(path).catch(() => false)) {
  console.log("Qwen weights verified.");
  process.exit(0);
}
console.log("Downloading Qwen2.5 1.5B (1.12 GB) from Hugging Face…");
const response = await fetch(
  "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/" +
    name,
);
if (!response.ok) throw Error("Download failed: " + response.status);
const temp = path + ".partial";
try {
  await pipeline(response.body, createWriteStream(temp));
  if (!(await valid(temp)))
    throw Error("Model verification failed. Run npm run model again.");
  await rename(temp, path);
  console.log("Model ready.");
} finally {
  await rm(temp, { force: true });
}
