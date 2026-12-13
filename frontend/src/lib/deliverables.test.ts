import assert from "node:assert/strict";
import test from "node:test";
import type { Deliverable } from "./api";
import { timelineDeliveries } from "./deliverables";

const reply = (id: string, run_id?: string, role = "assistant") => ({
  kind: "message" as const, id, message: { id, run_id, role },
});
const file = (run_id: string, entry_path: string): Deliverable => ({
  id: entry_path, conversation_id: "c", run_id, entry_path, kind: entry_path.endsWith(".md") ? "markdown" : "html",
  title: entry_path, summary: "", content_sha256: "", created_at: "", updated_at: "",
});
const run = { kind: "run" as const, id: "steps", events: [
  { type: "TOOL_STARTED", run_id: "r1", payload: { tool: "register_deliverable" } },
  { type: "MODEL_COMPLETED", run_id: "r1", payload: { message_id: "answer" } },
] };

test("registration follows the exact reply when it arrives and survives history reload", () => {
  const records = [file("r1", "site/index.html"), file("r1", "guide.md")];
  assert.deepEqual([...timelineDeliveries([run], records, "c")], [["steps", records]]);
  assert.deepEqual([...timelineDeliveries([run, reply("answer")], records, "c")], [["answer", records]]);
  const history = [reply("intro", "r1"), reply("answer", "r1"), reply("unrelated", "r2")];
  assert.deepEqual([...timelineDeliveries(history, records, "c")], [["answer", records]]);
});

test("re-registration moves just the updated path and keeps same-name files distinct", () => {
  const newer = file("r2", "a/index.html"), other = file("r1", "b/index.html");
  const records = [newer, other, file("r1", "a/index.html")];
  const groups = timelineDeliveries([reply("first", "r1"), reply("second", "r2")], records, "c");
  assert.deepEqual(groups.get("first"), [other]);
  assert.deepEqual(groups.get("second"), [newer]);
});

test("attempted tools, unrelated chats and user messages never create attachment cards", () => {
  assert.equal(timelineDeliveries([run], [], "c").size, 0);
  assert.equal(timelineDeliveries([run], [file("r1", "a.md")], "other").size, 0);
  assert.equal(timelineDeliveries([reply("input", "r1", "user"), reply("other", "r2")], [file("r1", "a.md")], "c").size, 0);
});
