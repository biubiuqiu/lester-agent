import assert from "node:assert/strict";
import test from "node:test";
import { appendAttachments, maxAttachmentBytes } from "./attachments";

test("each accepted file replaces just one missing name, even for namesakes", () => {
  const missing = ["plan.md", "brief.pdf", "plan.md"];
  const first = new File(["a"], "plan.md");
  const next = appendAttachments([], [first, first], missing);
  assert.deepEqual(next.missingFiles, ["brief.pdf", "plan.md"]);
  assert.deepEqual(next.duplicates, ["plan.md"]);
  const other = new File(["ab"], "plan.md");
  assert.deepEqual(appendAttachments(next.files, [other], next.missingFiles).missingFiles, ["brief.pdf"]);
  assert.equal(missing.length, 3);
});
test("rejecting an oversized replacement leaves the reminder intact", () => {
  const oversized = { name: "large.zip", size: maxAttachmentBytes + 1 } as File;
  const result = appendAttachments([], [oversized], ["large.zip"]);
  assert.deepEqual(result.missingFiles, ["large.zip"]);
  assert.deepEqual(result.files, []);
  assert.deepEqual(result.oversized, ["large.zip"]);
});
