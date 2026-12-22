import assert from "node:assert/strict";
import test from "node:test";
import { ConversationTitles } from "./conversation-titles";

test("a delayed detail load retains a newer server title and its own run state", () => {
  const titles = new ConversationTitles();
  const detail = titles.beginRead();
  const list = titles.beginRead();
  list({ id: "a", title: "Generated title" });
  assert.deepEqual(detail({ id: "a", title: "Provisional", status: "running" }),
    { id: "a", title: "Generated title", status: "running" });
  assert.equal(detail({ id: "b", title: "Other task" }).title, "Other task");
});

test("a confirmed rename wins over an older title refresh, even after the same run ends", () => {
  const titles = new ConversationTitles();
  const pending = titles.beginRead();
  titles.beginRead()({ id: "a", title: "Manual title" });
  assert.equal(pending({ id: "a", title: "Generated title" }).title, "Manual title");
  assert.equal(titles.beginRead()({ id: "a", title: "Later edit" }).title, "Later edit");
});
