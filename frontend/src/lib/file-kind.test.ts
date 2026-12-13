import assert from "node:assert/strict";
import test from "node:test";
import { fileKind, fileExtension } from "./file-kind";

test("workspace files and attachments share extension-aware artwork", () => {
  for (const [name, expected] of Object.entries({
    "notes.md": "document", "src/index.TSX": "code", "public/index.htm": "web",
    "img/logo.svg": "image", "photo.PNG": "image", "data.JSON": "json", ".env": "document",
  })) assert.equal(fileKind(name), expected);
  assert.equal(fileExtension("dir.ext/LICENSE"), "");
});
