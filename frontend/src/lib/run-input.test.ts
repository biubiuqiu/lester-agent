import { test } from "node:test";
import assert from "node:assert/strict";
import { acceptRunInput, clearRunInputs, confirmPendingRunInput, sameRunInput, type RunInputRequest } from "./run-input";
test("receipt matching tolerates omitted empty arrays but binds the full accepted task", () => {
  const request = { id: "id", run_id: "run", kind: "next" as const, content: "target", attachment_ids: [] };
  assert.equal(sameRunInput(request, { ...request, attachment_ids: undefined, context_ids: [] }), true);
  for (const changed of [{ ...request, content: "changed" }, { ...request, run_id: "other" }, { ...request, execution_mode: "plan" as const }, { ...request, references: [{ type: "skill" as const, id: "skill" }] }]) assert.equal(sameRunInput(request, changed), false);
});

test("a cancelled receipt resolves only the original attempt and requires an explicit fresh send", async t => {
  clearRunInputs();
  t.after(clearRunInputs);
  let accepted: RunInputRequest | undefined;
  let state: "lost" | "cancelled" | "queued" = "lost";
  const writes: string[] = [];
  t.mock.method(globalThis, "fetch", async (_path: string, init: RequestInit) => {
    if (init.method === "POST") {
      const request = JSON.parse(String(init.body)) as RunInputRequest;
      writes.push(request.id);
      accepted = request;
    }
    if (!accepted || state === "lost") throw new Error("connection interrupted");
    return Response.json({ id: accepted.id, after_run_id: accepted.run_id, kind: accepted.kind,
      request: accepted, content: accepted.content, status: state, accepted_order: 1, revision: 2 });
  });
  const payload = { run_id: "run", kind: "next" as const, content: "整理附件" };
  for (const mode of ["running", "new-run", "idle"]) {
    writes.length = 0;
    state = "lost";
    await assert.rejects(acceptRunInput("chat", mode, payload), /结果待确认/);
    state = "cancelled";
    const retry = mode === "idle" ? confirmPendingRunInput("chat", mode, { content: payload.content })
      : acceptRunInput("chat", mode, { ...payload, run_id: mode === "running" ? "run" : "next-run" });
    await assert.rejects(retry, /消息已取消，草稿已保留/);
    assert.equal(writes.length, mode === "running" ? 2 : 1);
    assert.equal(new Set(writes).size, 1);
    assert.equal(await confirmPendingRunInput("chat", mode, { content: payload.content }), null);
    state = "queued";
    const next = await acceptRunInput("chat", mode, payload);
    assert.notEqual(next.id, writes[0]);
    assert.equal(next.status, "queued");
  }
});
