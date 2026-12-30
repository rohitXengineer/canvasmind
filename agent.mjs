export function snapshot(r) {
  const media = [];
  for (const a of r.final_artifacts?.length
    ? r.final_artifacts
    : r.artifacts || []) {
    const f = a.files?.find(
      (x) =>
        /^https:\/\//.test(x.url) &&
        /^(image|video)\//.test(x.mime_type) &&
        (!a.media_type || x.mime_type.startsWith(a.media_type + "/")),
    );
    if (f) media.push({ url: f.url, type: f.mime_type.split("/")[0] });
  }
  return {
    id: r.id,
    conversation: r.fal.conversation_id,
    phase: r.fal.phase,
    text: r.output_text,
    media,
    pending: r.pending_inputs?.[0],
    error:
      r.error?.message ||
      (["failed", "cancelled", "incomplete"].includes(r.status)
        ? "Task " + r.status
        : null),
  };
}
export async function* run(client, b) {
  const agent = client.agent;
  if (b.resume || b.answer) {
    const r = b.answer
      ? await agent.responses.answer(b.id, {
          input_request_id: b.request,
          answer: b.answer,
        })
      : await agent.responses.retrieve(b.id);
    yield snapshot(r);
    if (["finished", "waiting_for_input"].includes(r.fal.phase)) return;
    for await (const s of agent.responses.stream(b.id)) yield snapshot(s);
    return;
  }
  const content = [{ type: "input_text", text: b.text }];
  if (b.file) {
    const { type, data } = b.file;
    if (!/^(image\/(png|jpeg|webp)|video\/(mp4|webm))$/.test(type))
      throw Error("file");
    const url = await client.storage.upload(
      new File(
        [Buffer.from(data, "base64")],
        "reference." + type.split("/")[1],
        { type },
      ),
    );
    content.push(
      type.startsWith("image")
        ? { type: "input_image", image_url: url }
        : { type: "input_file", file_url: url, mime_type: type },
    );
  }
  for await (const s of agent.stream({
    conversation: b.conversation || undefined,
    input: [{ role: "user", content }],
  }))
    yield snapshot(s);
}
