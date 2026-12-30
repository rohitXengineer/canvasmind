import test from "node:test";
import assert from "node:assert/strict";
import { resultPath } from "./local.mjs";
test("only local result filenames can be passed to the renderer", () => {
  assert.ok(
    resultPath.test("/results/c2345a10-18dd-4199-80d9-b112a026b621.png"),
  );
  for (const path of [
    "/results/../generate.py",
    "https://example.org/1.png",
    "/results/secret.env",
    "/results/%2e%2e/a.png",
  ])
    assert.equal(resultPath.test(path), false);
});
