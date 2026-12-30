import { video } from "./video.mjs";
import { edit } from "./effects.mjs";
import { generate, resultPath } from "./local.mjs";
import { installed, plan } from "./planner.mjs";
const sample = "/example.png";
function safe(url) {
  return url === sample || resultPath.test(url);
}
export async function studio(b, send) {
  const finish = (data) => send({ phase: "finished", ...data });
  if (b.video && !b.askOnly) return finish(await video(b, send));
  if (!installed())
    return finish({
      error: "Run npm run model in the project folder, then reload this page.",
    });
  const versions = (b.versions || [sample]).filter(safe);
  if (!safe(b.previous)) throw Error("Invalid image reference");
  send({ phase: "Qwen is thinking locally" });
  let decision;
  try {
    decision = await plan(b, send);
  } catch (error) {
    console.error(error.message);
    return finish({
      error:
        "Qwen could not complete that turn. Check the model setup or try a shorter request.",
    });
  }
  const { action, target, text } = decision;
  if (action === "video" && !b.askOnly)
    return finish(await video({ ...b, text: text || b.text }, send));
  if (action === "reply") return finish({ text });
  const source =
    target === "previous"
      ? b.parent
      : versions.find((_, i) => target === "V" + i) ||
        (target === "current" ? b.previous : null);
  if ((action === "select" || action === "edit") && !safe(source) && !b.file)
    return finish({
      text: "That version is unavailable. Select an image in Versions and try again.",
    });
  if (action === "select") {
    if (!safe(source))
      return finish({ text: "Pick a version from the canvas." });
    return finish({
      selected: source,
      text:
        "Selected " +
        (source === sample ? "the original" : "V" + versions.indexOf(source)) +
        ". Your other versions are saved.",
    });
  }
  if (action === "edit") {
    send({ phase: "Applying " + decision.summary });
    const result = await edit({ ...b, previous: source }, decision);
    return finish({
      ...result,
      text: text || result.text,
      tools: decision.summary,
      parent: b.file ? null : source,
    });
  }
  const previous = action === "remix" ? b.previous : undefined;
  send({ phase: "Loading Tiny-SD locally" });
  const result = await generate({ ...b, text: text || b.text, previous }, send);
  finish({
    ...result,
    parent: b.file ? null : previous,
    tools: "Tiny-SD",
    imagePrompt: text,
  });
}
