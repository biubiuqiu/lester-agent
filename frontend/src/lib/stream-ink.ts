// Astryx advances the Markdown parser. These are paint boundaries within a
// single committed prose node, never a second queue of text to reveal.
type InkRun = { start: number; delay: number };
export type Ink = { text: string; runs: InkRun[] };

const segmenter = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
const wide = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Extended_Pictographic}]/u;

// Keep just a short trail. A corrected prefix or a paragraph reclassified
// by the parser is already readable and should never fade a second time.
export function appendInk(text: string, previous?: Ink): Ink {
  const start = previous?.text.length ?? 0;
  if (!segmenter || text.length - start > 24 || (previous && !text.startsWith(previous.text))) {
    return { text, runs: [] };
  }
  if (previous && text === previous.text) return previous;

  // A transport chunk can extend the last glyph (tone mark, flag or ZWJ).
  // Rejoin the text node immediately instead of styling half a cluster.
  if (start && segmenter.segment(text).containing(start)?.index !== start) return { text, runs: [] };
  const runs = previous?.runs.slice() ?? [];
  let weight = 0, delay = 0;
  for (const { segment, index } of segmenter.segment(text.slice(start))) {
    const space = /\s/u.test(segment);
    if (!index || !space && weight >= 4) {
      runs.push({ start: start + index, delay });
      delay = Math.min(36, delay + 9);
      weight = 0;
    }
    weight += wide.test(segment) ? 2 : 1;
    if (space) weight = 4;
  }
  return { text, runs: runs.slice(-16) };
}

// Skip replay when opening an active conversation or receiving a large
// catch-up snapshot. The next model turn starts fresh with its own key.
export function canRevealReply(text: string, previous: string) {
  return text.length - previous.length <= 120 && text.startsWith(previous);
}
