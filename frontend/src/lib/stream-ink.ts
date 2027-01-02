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
  if (!segmenter || text.length - start > 64 || (previous && !text.startsWith(previous.text))) {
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

export type Reveal = { text: string; direct: boolean } | null;

// The built-in clock can only paint ten characters per frame. With a fast
// provider and a busy screen, multiple frames can queue behind each packet.
// Keep painting the new words, but follow larger packets directly. Never
// restart the clock mid-turn, as that would replay the beginning.
export function advanceReply(text: string, previous: Reveal = { text: "", direct: false }): Reveal {
  if (!previous || !text.startsWith(previous.text)) return null;
  const added = text.length - previous.text.length;
  if (added > 120) return null;
  if (!added) return previous;
  return { text, direct: previous.direct || added > 20 };
}
