import test from "node:test";
import assert from "node:assert/strict";
import { byteRange, video, videoPath } from "./video.mjs";
import { validate } from "./planner.mjs";
test("video supports seeking and suffix ranges", () => {
  assert.deepEqual(byteRange("bytes=0-1", 100), [0, 1]);
  assert.deepEqual(byteRange("bytes=10-", 100), [10, 99]);
  assert.deepEqual(byteRange("bytes=-7", 100), [93, 99]);
  assert.equal(byteRange("bytes=300-", 100), null);
  assert.equal(byteRange("bytes=2-1", 100), null);
});
test("video URLs stay in the local results directory", () => {
  assert.ok(
    videoPath.test("/results/e239ffab-7543-4442-a905-3dae1fa8474d.mp4"),
  );
  assert.ok(!videoPath.test("/results/../../file.mp4"));
});
test("video mode refuses attachments instead of silently discarding them", async () => {
  assert.match((await video({ file: {} })).error, /selected image/);
});
test("the local planner accepts a video action", () => {
  assert.equal(
    validate({ action: "video", text: "Sunset", ops: [] }).action,
    "video",
  );
});
