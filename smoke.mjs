import { plan } from "./planner.mjs";
let history = [];
for (const text of [
  "I'm designing a travel poster called Quiet North. Suggest two different color moods. Don't edit yet.",
  "Apply the second one to the lake.",
  "What was the name of my poster? Give me a short tagline for it.",
]) {
  const start = Date.now();
  const r = await plan({
    history,
    selection: "V0 Mountain lake at sunset",
    text,
  });
  console.log(Date.now() - start, r);
  history.push({ prompt: text, text: r.text });
}
