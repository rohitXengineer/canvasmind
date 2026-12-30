import { existsSync } from "node:fs";
import { availableParallelism } from "node:os";
const modelPath =
  process.env.CHAT_MODEL || "models/qwen2.5-1.5b-instruct-q4_k_m.gguf";
export const installed = () => existsSync(modelPath);
const operations = [
  "warm",
  "cool",
  "light",
  "dark",
  "vivid",
  "mute",
  "contrast",
  "mono",
  "mirror",
  "wide",
  "square",
  "portrait",
];
const actions = ["reply", "edit", "select", "generate", "remix", "video"];
const system = `You are CanvasMind, a concise creative assistant controlling a local image studio. Resolve pronouns and preferences from the dialogue. The user is looking at a selected picture. You know its description, not its pixels.
Return a JSON object in this order:
action: reply for advice, memory questions, creative writing or clarification (never edit for a question); edit for requested changes to the current picture; select to undo or switch version; generate for a new image; remix for new objects in an existing image; video only for an explicit request to animate the selected canvas image.
ops: ONLY for edit. Choose 1-3 tools: warm=golden, cool=blue, light=brighten, dark=dim, vivid=saturate, mute=desaturate, contrast, mono=black and white, mirror, wide=16:9, portrait=4:5, square. For all other actions use [].
target: "current" by default, "previous" for undo, "V0" for original, "V1" etc for specific versions.
strength: "subtle" or "normal".
text: For reply write a natural answer under 35 words. For edit briefly describe your change. For generate/remix write a detailed image prompt. Video always uses the selected image. Supply a short prompt describing the scene and movement. No web or file access. Ask one useful question if unclear. Never say you edited anything in reply mode. Default action is reply. Only generate if explicitly asked to create a new picture.
Examples:
User: My album is called Passage. Give me two visual directions.
{"action":"reply","ops":[],"target":"current","strength":"normal","text":"1. Faded, warm sepia for nostalgia. 2. Vivid blue for an electric city feel."}
User: Do the first.
{"action":"edit","ops":["warm","mute"],"target":"current","strength":"normal","text":"I used a soft amber palette."}
User: What did I call the album?
{"action":"reply","ops":[],"target":"current","strength":"normal","text":"You called it Passage."}`;
let runtime;
async function load() {
  const { getLlama, LlamaChatSession } = await import("node-llama-cpp");
  const llama = await getLlama({ gpu: false, build: "never" });
  const model = await llama.loadModel({ modelPath });
  const context = await model.createContext({
    contextSize: 3072,
    threads: Math.min(4, availableParallelism()),
  });
  const session = new LlamaChatSession({
    contextSequence: context.getSequence(),
    systemPrompt: system,
  });
  const grammar = await llama.createGrammarForJsonSchema({
    type: "object",
    properties: {
      action: { enum: actions },
      ops: { type: "array", items: { enum: operations }, maxItems: 3 },
      target: { type: "string", maxLength: 12 },
      strength: { enum: ["normal", "subtle"] },
      text: { type: "string", maxLength: 320 },
    },
  });
  return { session, grammar };
}
export function validate(p) {
  if (
    !actions.includes(p.action) ||
    !Array.isArray(p.ops) ||
    p.ops.some((o) => !operations.includes(o)) ||
    p.ops.length > 3 ||
    typeof p.text !== "string"
  )
    throw Error("Invalid tool plan");
  if (
    p.action === "edit" &&
    (!p.ops.length ||
      [
        ["warm", "cool"],
        ["light", "dark"],
        ["mute", "vivid", "mono"],
        ["wide", "square", "portrait"],
      ].some((group) => group.filter((o) => p.ops.includes(o)).length > 1))
  )
    return {
      action: "reply",
      text: "Which single change would you like first? Try lighting, color or crop.",
    };
  return {
    ...p,
    amount: p.strength === "subtle" ? 0.5 : 1,
    summary: p.ops.join(" + "),
  };
}
const clip = (s, n) =>
  String(s ?? "")
    .replaceAll("<|", "")
    .slice(0, n);
export async function plan(b, send) {
  if (!installed()) throw Error("Missing model");
  runtime ??= load().catch((e) => {
    runtime = null;
    throw e;
  });
  const { session, grammar } = await runtime;
  if (b.askOnly) {
    const turns = (b.history || []).slice(-6).flatMap((t) => [
      { type: "user", text: clip(t.prompt, 180) },
      { type: "model", response: [clip(t.text, 230)] },
    ]);
    session.setChatHistory([
      {
        type: "system",
        text:
          "You are CanvasMind, a friendly design partner. Answer the latest question in under 35 words. You cannot edit in this mode. Use prior messages. Selected image description: " +
          clip(b.selection, 120),
      },
      ...turns,
    ]);
    let partial = "";
    const text = await session.prompt(clip(b.text, 600), {
      temperature: 0,
      maxTokens: 105,
      onTextChunk: (chunk) => {
        partial += chunk;
        send?.({ phase: "Writing", text: partial });
      },
    });
    return { action: "reply", text };
  }
  session.resetChatHistory();
  const history = (b.history || [])
    .slice(-6)
    .map(
      (t) =>
        "User: " + clip(t.prompt, 180) + "\nAssistant: " + clip(t.text, 200),
    )
    .join("\n");
  const prompt =
    "Canvas: " +
    clip(b.selection, 150) +
    "\nDialogue so far:\n" +
    history +
    "\nLatest user request: " +
    clip(b.text, 600);
  const result = await session.prompt(prompt, {
    grammar,
    temperature: 0,
    maxTokens: 210,
  });
  return validate(grammar.parse(result));
}
