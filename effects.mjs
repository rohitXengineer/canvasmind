import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
export async function edit(b, plan) {
  const source = b.file
    ? Buffer.from(b.file.data, "base64")
    : b.previous === "/example.png"
      ? "example.png"
      : b.previous.slice(1);
  const input = sharp(source, { limitInputPixels: 30000000 }).rotate();
  const { data, info } = await input
    .png()
    .toBuffer({ resolveWithObject: true });
  const image = sharp(data);
  const has = (x) => plan.ops.includes(x);
  const factor = (positive, negative) =>
    plan.amount * (Number(has(positive)) - Number(has(negative)));
  const temp = factor("warm", "cool");
  const brightness = 1 + 0.23 * factor("light", "dark");
  const saturation = has("mono") ? 0 : 1 + 0.48 * factor("vivid", "mute");
  const contrast = has("contrast") ? 1 + 0.22 * plan.amount : 1;
  const m = [1 + 0.16 * temp, 1 + 0.025 * temp, 1 - 0.19 * temp].map(
    (x) => x * contrast,
  );
  image.modulate({ brightness, saturation }).linear(
    m,
    m.map(() => 128 * (1 - contrast)),
  );
  if (has("mirror")) image.flop();
  const ratio = has("wide")
    ? 16 / 9
    : has("portrait")
      ? 0.8
      : has("square")
        ? 1
        : null;
  if (ratio) {
    const w = Math.min(
      info.width,
      Math.max(1, Math.round(info.height * ratio)),
    );
    const h = Math.min(info.height, Math.max(1, Math.round(w / ratio)));
    image.extract({
      left: Math.floor((info.width - w) / 2),
      top: Math.floor((info.height - h) / 2),
      width: w,
      height: h,
    });
  }
  await mkdir("results", { recursive: true });
  const path = "results/" + randomUUID() + ".png";
  await image.png().toFile(path);
  return {
    phase: "finished",
    text: "Applied " + plan.summary + ".",
    media: [{ type: "image", url: "/" + path }],
  };
}
