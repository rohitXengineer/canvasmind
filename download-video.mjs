import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, rename, rm } from "node:fs/promises";
import { dirname } from "node:path";
import { pipeline } from "node:stream/promises";
async function valid(path, sha) {
  const h = createHash("sha256");
  for await (const chunk of createReadStream(path)) h.update(chunk);
  return h.digest("hex") === sha;
}
for (const { file, url, sha } of JSON.parse(
  await readFile("video-weights.json", "utf8"),
)) {
  const path = "models/video/" + file,
    tmp = path + ".partial";
  await mkdir(dirname(path), { recursive: true });
  if (await valid(path, sha).catch(() => false)) {
    console.log("Verified", file);
    continue;
  }
  console.log("Downloading", file);
  const response = await fetch(url);
  if (!response.ok) throw Error("Model download failed: " + response.status);
  try {
    await pipeline(response.body, createWriteStream(tmp));
    if (!(await valid(tmp, sha))) throw Error("Invalid model file: " + file);
    await rename(tmp, path);
  } finally {
    await rm(tmp, { force: true });
  }
}
console.log("Video model ready.");
