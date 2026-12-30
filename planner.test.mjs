import { validate } from "./planner.mjs";
import test from "node:test";
import assert from "node:assert/strict";
const edit = (ops) =>
  validate({ action: "edit", ops, strength: "subtle", text: "Test" });
test("reject unknown tools", () => assert.throws(() => edit(["execute"])));
test("conflicting changes ask for clarification", () =>
  assert.equal(edit(["warm", "cool"]).action, "reply"));
test("subtle combined changes", () =>
  assert.equal(edit(["cool", "wide"]).amount, 0.5));
test("no empty image edits", () => assert.equal(edit([]).action, "reply"));
