import { fromMarkdown } from "mdast-util-from-markdown";

export type RecapBookmark = { enabled: boolean; seenAt: number; eventId: number; messageId: string };
export const recapAwayMs = 120_000;
export function recapChanged(bookmark: RecapBookmark, latest: { eventId: number; messageId: string }) {
  return latest.eventId > bookmark.eventId || latest.messageId !== bookmark.messageId;
}
export function shouldOfferRecap(bookmark: RecapBookmark, latest: { eventId: number; messageId: string }, now: number, draft: boolean) {
  return bookmark.enabled && (latest.eventId > 0 || Boolean(latest.messageId)) && bookmark.seenAt > 0 && now - bookmark.seenAt >= recapAwayMs && !draft && recapChanged(bookmark, latest);
}

// Keep a complete thought. A clipped sentence can reverse the meaning of a status.
function shortLine(value: string) {
  const line = value.trim().split(/\r?\n/u, 1)[0]
    .replace(/^\[[ xX]\]\s+/u, "").replace(/\s+/gu, " ").trim();
  const sentence = line.split(/(?<=[。！？!?])|(?<=\.)\s/u, 1)[0].replace(/[。.]$/u, "").trim();
  const short = (text: string) => text.replace(/[^\x20-\x7e]/gu, "aa").length <= 32;
  const candidate = short(sentence) ? sentence : sentence.split(/[，；;]|,\s/u, 1)[0].trim();
  if (candidate !== sentence && /[?？]$/u.test(sentence)) return "";
  // Reject tables, literal URLs and unfinished markup rather than showing source.
  if (!short(candidate) || /https?:\/\/|www\.|[|*~`<>\[\]]|__|…|\.\.\./iu.test(candidate)) return "";
  return /[\p{L}\p{N}]/u.test(candidate) ? candidate : "";
}

type Block = ReturnType<typeof fromMarkdown>["children"][number];
type Inline = Extract<Block, { type: "paragraph" }>["children"][number];

function plainText(node: Inline): string {
  if (node.type === "text" || node.type === "inlineCode") return node.value;
  if (node.type === "break") return "\n";
  if ("children" in node) return node.children.map(plainText).join("");
  return "";
}

export function recapExcerpt(text: string) {
  // Parse only the opening of the latest message, never the entire transcript.
  const root = fromMarkdown(text.slice(0, 4096));
  let heading = "";
  for (const block of root.children) {
    if (block.type === "heading") {
      heading ||= shortLine(block.children.map(plainText).join(""));
      continue;
    }
    const paragraph = block.type === "list" ? block.children[0]?.children[0] : block;
    if (paragraph?.type !== "paragraph") continue;
    const line = shortLine(paragraph.children.map(plainText).join(""));
    if (line) return line;
  }
  return heading;
}
