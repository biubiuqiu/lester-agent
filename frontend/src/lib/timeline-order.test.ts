import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeRunEvents, orderedMessages, runSegments, segmentOrder } from "./timeline-order";
test("same-run adjustment anchors after its durable messages despite clock skew", () => {
  const messages = orderedMessages([
    { id: "adjust", role: "user", run_id: "run", seq: 3, created_at: "2026-01-01" },
    { id: "first", role: "user", run_id: "run", seq: 1, created_at: "2026-01-03" },
    { id: "reply", role: "assistant", run_id: "run", seq: 2, created_at: "2026-01-02" },
  ]);
  const event = (id: number, type: string, payload: Record<string, unknown> = {}) => ({ id, type, payload, run_id: "run", created_at: "2025-01-01" });
  const parts = runSegments([event(4, "MODEL_DELTA"), event(1, "RUN_STARTED", { input_message_id: "first" }), event(3, "RUN_INPUT_APPLIED", { message_ids: ["adjust"] }), event(2, "TOOL_STARTED")]);
  assert.deepEqual(messages.map(message => message.id), ["first", "reply", "adjust"]);
  assert.deepEqual(parts.map(part => part.map(event => event.id)), [[1, 2], [3, 4]]);
  assert.equal(segmentOrder(parts[0], messages), 1);
  assert.equal(segmentOrder(parts[1], messages), 21);
});
test("all adjustments precede their response", () => {
  const messages = ["one", "two", "three"].map(id => ({ id, role: "user", created_at: "2026-01-01" }));
  assert.equal(segmentOrder([{ id: 1, type: "RUN_INPUT_APPLIED", run_id: "run", created_at: "2025-01-01", payload: { message_ids: ["two", "three"] } }], messages), 21);
});

test("live text stays ordered and unique across replay, history and window rollover", () => {
  const first = { id: 1, text: "一" }, second = { id: 2, text: "二" }, third = { id: 3, text: "三" };
  const live = mergeRunEvents([second], [third]);
  assert.equal(live[0], second);
  assert.equal(mergeRunEvents(live, []), live);
  const replay = mergeRunEvents(live, [third, first, second]);
  assert.deepEqual(replay.map(event => event.text), ["一", "二", "三"]);
  assert.deepEqual(mergeRunEvents(replay, [second]), replay);
  const full = Array.from({ length: 1200 }, (_, i) => ({ id: i + 1 }));
  const next = { id: 1201 };
  const rolled = mergeRunEvents(full, [next]);
  assert.equal(rolled.length, full.length);
  assert.equal(rolled[0], full[1]);
  assert.equal(rolled.at(-1), next);
  assert.deepEqual(mergeRunEvents(rolled, [full[0], next]), rolled);
});
