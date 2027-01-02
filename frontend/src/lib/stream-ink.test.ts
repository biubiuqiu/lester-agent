import assert from "node:assert/strict";
import test from "node:test";
import { advanceReply, appendInk, type Ink } from "./stream-ink";

function segments({ text, runs }: Ink) {
  return [text.slice(0, runs[0]?.start), ...runs.map((run, i) => text.slice(run.start, runs[i + 1]?.start))];
}

test("live prose groups CJK and Latin text without replaying the previous ink", () => {
  const intro = appendInk("周六下午");
  assert.deepEqual(segments(intro), ["", "周六", "下午"]);
  const next = appendInk("周六下午读书 Meet me", intro);
  assert.deepEqual(next.runs.slice(0, intro.runs.length), intro.runs);
  assert.equal(segments(next).join(""), next.text);
  assert.deepEqual(segments(appendInk("Meet me")), ["", "Meet ", "me"]);
  assert.equal(appendInk(next.text, next), next);
  assert.deepEqual(appendInk("周五下午", next).runs, []);
});

test("graphemes survive emoji, flags and accent marks across packet boundaries", () => {
  const symbols = ["👨‍👩‍👧", "🇨🇳", "e\u0301", "👍🏾"];
  for (const glyph of symbols) {
    const ink = appendInk("中文 " + glyph + " test");
    assert.ok(segments(ink).some(part => part.includes(glyph)));
    const head = Array.from(glyph)[0];
    const joined = appendInk("中文 " + glyph, appendInk("中文 " + head));
    assert.deepEqual(joined.runs, []);
    assert.equal(segments(joined).join(""), "中文 " + glyph);
  }
});

test("a long response keeps a bounded painted tail and exact whitespace", () => {
  let ink = appendInk("");
  for (let i = 0; i < 150; i++) {
    ink = appendInk(ink.text + "进度 " + i + "  ", ink);
    assert.ok(ink.runs.length <= 16);
    assert.equal(segments(ink).join(""), ink.text);
  }
  assert.ok(ink.runs[0].start > 0);
  assert.deepEqual(appendInk(ink.text).runs, []);
  assert.equal(advanceReply(ink.text), null);
});

test("fast replies follow the packet without falling behind or restarting the clock", () => {
  const first = advanceReply("本周");
  assert.equal(first?.direct, false);
  const text = "本周到店人数共 526 人，周六达到最高峰，共 126 人。";
  const burst = advanceReply(text, first);
  assert.equal(burst?.direct, true);
  assert.equal(advanceReply(text + "周日", burst)?.direct, true);
  assert.equal(advanceReply(text, burst), burst);
  assert.equal(advanceReply("本周", burst), null);
  assert.equal(advanceReply("修正", first), null);
  assert.equal(advanceReply("继续", null), null);
  assert.ok(appendInk(text, appendInk("本周")).runs.length > 0);
});
