import { test } from "node:test";
import assert from "node:assert/strict";
import { run } from "./agent.mjs";
const done = {
  id: "a",
  fal: { phase: "finished", conversation_id: "c" },
  artifacts: [
    {
      media_type: "video",
      files: [{ url: "https://example.org/v", mime_type: "video/mp4" }],
    },
  ],
};
test("upload and follow-up preserve context", async () => {
  const client = {
    storage: {
      upload: async (f) => {
        assert.equal(f.size, 1);
        return "https://example.org/i";
      },
    },
    agent: {
      async *stream(b) {
        assert.equal(b.conversation, "c");
        assert.equal(b.input[0].content[1].type, "input_image");
        yield done;
      },
    },
  };
  const [result] = await Array.fromAsync(
    run(client, {
      conversation: "c",
      text: "animate",
      file: { type: "image/jpeg", data: "YQ==" },
    }),
  );
  assert.equal(result.media[0].type, "video");
});
test("resume and approval reuse response", async () => {
  const client = {
    agent: {
      responses: {
        retrieve: async () => ({
          ...done,
          pending_inputs: [{ id: "p" }],
          fal: { phase: "waiting_for_input" },
        }),
        answer: async (id, b) => {
          assert.equal(b.input_request_id, "p");
          return done;
        },
      },
    },
  };
  const [r] = await Array.fromAsync(run(client, { resume: true, id: "a" }));
  assert.equal(r.pending.id, "p");
  const [s] = await Array.fromAsync(
    run(client, {
      id: r.id,
      request: r.pending.id,
      answer: { kind: "approval", decision: "approve" },
    }),
  );
  assert.equal(s.phase, "finished");
});
