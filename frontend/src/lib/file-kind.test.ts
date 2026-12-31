import assert from "node:assert/strict";
import test from "node:test";
import { fileKind, fileExtension } from "./file-kind";

test("workspace files and attachments share extension-aware artwork", () => {
  for (const [name, expected] of Object.entries({
    "notes.md": "markdown", "notes.txt": "document", "src/index.TSX": "code", "public/index.htm": "web",
    "img/logo.svg": "vector", "名单.CSV": "spreadsheet", "p.v2/report.XLSX": "spreadsheet",
    "archive.tar.gz": "archive", "test.woff2": "typeface", "cut.webm": "video", "voice.M4A": "audio",
    "report.PDF": "pdf", "slides.pptx": "slides", "db.sqlite": "database", "plan.docx": "word",
    "settings.yml": "config", "unknown": "document", "foo.csv.txt": "document", "photo.PNG": "image", "data.JSON": "json", ".env": "document",
  })) assert.equal(fileKind(name), expected);
  assert.equal(fileExtension("dir.ext/LICENSE"), "");
});
