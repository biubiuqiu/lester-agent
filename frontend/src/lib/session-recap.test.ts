import test from "node:test";
import assert from "node:assert/strict";
import { recapExcerpt, shouldOfferRecap, recapChanged } from "./session-recap";
test("away recaps require new evidence, sufficient absence and no unsent draft", () => {
 const saved = { enabled: true, seenAt: 100, eventId: 10, messageId: "last" };
 const next = { eventId: 11, messageId: "last" };
 assert.equal(shouldOfferRecap(saved,next,120100,false),true);
 assert.equal(shouldOfferRecap(saved,next,120100,true),false);
 assert.equal(shouldOfferRecap(saved,next,120099,false),false);
 assert.equal(shouldOfferRecap({...saved,enabled:false},next,130100,false),false);
 assert.equal(shouldOfferRecap({...saved,seenAt:0},next,130100,false),false);
 assert.equal(shouldOfferRecap(saved,{eventId:10,messageId:"last"},130100,false),false);
 assert.equal(recapChanged(saved,{eventId:9,messageId:"new message"}),true);
 assert.equal(shouldOfferRecap(saved,next,0,false),false);
});

test("recap keeps a single short plain-text thought from Markdown", () => {
  assert.equal(recapExcerpt("## 进度\n- **已保存** [index.html](https://example.org/a(b))。还有两项待处理。"), "已保存 index.html");
  assert.equal(recapExcerpt("1. 已更新 `user_data.json`。\n2. 已完成测试。"), "已更新 user_data.json");
  assert.equal(recapExcerpt("**修复已上线**，请刷新浏览器确认是否符合预期。"), "修复已上线");
  assert.equal(recapExcerpt("已保存 index.html 和 notes.txt，请检查成果。"), "已保存 index.html 和 notes.txt");
  assert.equal(recapExcerpt("需要发布吗？还未执行。"), "需要发布吗？");
  assert.equal(recapExcerpt("Saved **index.html**. Next steps:"), "Saved index.html");
  assert.equal(recapExcerpt("# 运行报告\n\n|项目|结果|\n|--|--|\n|A|B|"), "运行报告");
});

test("recap skips fenced code, chart markup and URLs", () => {
  assert.equal(recapExcerpt("```openui\nroot = Card()\n```\n\n已生成图表。"), "已生成图表");
  for (const input of ["~~~bash\necho hi\n~~~", "![图](a.png)", "https://example.org/", "~~任务已完成~~", "<div>Hello</div>", "```js\nconsole.log(1)"]) {
    assert.equal(recapExcerpt(input), "");
  }
});

test("recap never cuts a long word, grapheme or sentence into a fragment", () => {
  assert.equal(recapExcerpt("短".repeat(16)), "短".repeat(16));
  assert.equal(recapExcerpt("短".repeat(17)), "");
  assert.equal(recapExcerpt("x".repeat(32)), "x".repeat(32));
  assert.equal(recapExcerpt("x".repeat(33)), "");
  assert.equal(recapExcerpt("已保存 👩🏽‍💻。下一步"), "已保存 👩🏽‍💻");
  assert.equal(recapExcerpt("文".repeat(10000)), "");
});
