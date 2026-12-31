import assert from "node:assert/strict";
import test from "node:test";
import { activityLabel, pendingProgress } from "./activity-label";

test("tool labels use complete real arguments, preserving Unicode and spaces", () => {
  assert.equal(activityLabel("running", { type: "TOOL_STARTED", payload: { tool: "write", arguments: JSON.stringify({ file_path: '/workspace/conversations/id/旅行 "计划".html', content: "large content" }) } }), '正在写入 旅行 "计划".html');
});
test("partial tool arguments and null arguments safely fall back", () => {
  for (const args of ['{"file_path":', "null", null]) assert.equal(activityLabel("running", { type: "TOOL_STARTED", payload: { tool: "edit", arguments: args } }), "正在修改 文件");
});
test("finished file operations never pretend to still be writing", () => {
  assert.equal(activityLabel("running", { type: "FILE_UPDATED", payload: {} }), "文件已更新，等待下一步");
  assert.equal(activityLabel("stopping"), "正在停止当前任务");
  assert.equal(activityLabel("running"), "等待任务进展");
});

const event = (type: string, payload: Record<string, unknown> = {}) => ({ type, payload });

test("a fresh model request after tools shows activity only until output or a new phase", () => {
  const history = [event("TOOL_STARTED"), event("TOOL_COMPLETED")];
  assert.equal(pendingProgress(history), undefined);
  const model = event("MODEL_STARTED");
  history.push(model, event("MODEL_DELTA", { delta: "" }));
  assert.equal(pendingProgress(history), model);
  for (const next of [event("MODEL_TEXT", { text: "好" }), event("MODEL_DELTA", { delta: "好" }),
    event("MODEL_COMPLETED"), event("TOOL_STARTED"), event("RUN_FAILED"), event("RUN_CANCELLED")]) {
    assert.equal(pendingProgress([...history, next]), undefined, next.type);
  }
});

test("waiting on a person ends only with a matching response or a new phase", () => {
  for (const [kind, id] of [["PERMISSION", "permission_id"], ["INTERACTION", "interaction_id"]]) {
    const request = event(kind + "_REQUESTED", { [id]: "current" });
    const history = [event("TOOL_STARTED"), request, event(kind + "_RESPONDED", { [id]: "older" })];
    assert.equal(pendingProgress(history), request);
    assert.equal(pendingProgress([...history, event(kind + "_RESPONDED", request.payload)]), undefined);
    for (const type of ["TOOL_COMPLETED", "TOOL_FAILED", "TOOL_STARTED", "RUN_COMPLETED", "RUN_CANCELLED"]) {
      assert.equal(pendingProgress([...history, event(type)]), undefined, type);
    }
  }
});
