"use client";

import type { MarkdownInlinePlugin } from "@astryxdesign/core/Markdown";
import { trimStreamingArtifacts } from "@astryxdesign/core/Markdown/utils";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { memo, useState } from "react";
import { appendInk, canRevealReply } from "@/lib/stream-ink";

const Prose = memo(function Prose({ text }: { text: string }) {
  const [ink, setInk] = useState(() => appendInk(text));
  if (ink.text !== text) setInk(appendInk(text, ink));
  return <>
    <span>{ink.text.slice(0, ink.runs[0]?.start)}</span>
    {ink.runs.map(({ start, delay }, index) =>
      <span key={start} className="reply-ink" style={{ animationDelay: delay + "ms" }}>
        {ink.text.slice(start, ink.runs[index + 1]?.start)}
      </span>)}
  </>;
});

// Match parsed prose only. Astryx keeps ownership of code, fenced charts,
// inline formatting, safe links and the incremental parser's frame clock.
const prose: MarkdownInlinePlugin[] = [
  { pattern: /[\s\S]+/g, render: match => <Prose text={match[0]} /> },
];

export function useReplyReveal(text: string, streaming: boolean) {
  const reduce = useMediaQuery("(prefers-reduced-motion: reduce)");
  // Switching the same Markdown back into streaming mode can rewind its
  // cursor. Once caught up, stay instant for this model turn only.
  const [previous, setPrevious] = useState<string | null>(() =>
    streaming && !reduce && canRevealReply(text, "") ? text : null);
  const reveal = streaming && previous !== null && !reduce && canRevealReply(text, previous);
  const next = reveal ? text : null;
  if (previous !== next) setPrevious(next);

  return {
    isStreaming: reveal,
    inlinePlugins: reveal ? prose : undefined,
    children: streaming && !reveal ? trimStreamingArtifacts(text) : text,
  };
}
