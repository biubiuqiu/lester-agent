"use client";

import { sourceLanguage } from "@/lib/source-language";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { useMemo } from "react";
import { useT } from "./i18n";
import { CopyButton } from "./copy-button";
import { SelectionQuote } from "./selection-quote";
import { usePreviewScroll } from "./use-preview-scroll";

const maxRenderedLines = 3000;
const codeViewport = "[data-scroll-axis]";

function lineAt(node: Node) {
  const element = node instanceof Element ? node : node.parentElement;
  return element?.closest<HTMLElement>("[data-line]");
}

function selectionText(range: Range) {
  const start = lineAt(range.startContainer), end = lineAt(range.endContainer);
  if (!start || !end) return "";
  const code = start.closest("code");
  if (!code?.contains(end)) return "";
  return Array.from(code.querySelectorAll("[data-line]"))
    .filter(line => range.intersectsNode(line))
    .map(line => {
      const selected = document.createRange();
      selected.selectNodeContents(line);
      if (line === start) selected.setStart(range.startContainer, range.startOffset);
      if (line === end) selected.setEnd(range.endContainer, range.endOffset);
      return selected.toString();
    }).join("\n");
}

export function SourcePreview({ content, fileName, storageKey = "", filePath = fileName, active = true }: { content: string; fileName: string; storageKey?: string; filePath?: string; active?: boolean }) {
  const t = useT();
  const scroll = usePreviewScroll<HTMLPreElement>(storageKey, `source:${filePath}`, active, codeViewport);
  const lines = useMemo(() => content.split("\n"), [content]);
  const truncated = lines.length > maxRenderedLines;
  const source = useMemo(() => truncated ? lines.slice(0, maxRenderedLines).join("\n") : content, [content, lines, truncated]);
  function selectionSource(range: Range) {
    const start = lineAt(range.startContainer)?.dataset.line, end = lineAt(range.endContainer)?.dataset.line;
    return start && end ? `${filePath}:${start}–${end}` : filePath;
  }
  return <SelectionQuote source={selectionSource} extractText={selectionText}>
    <CodeBlock ref={scroll} className="file-source-scroll" aria-label={t("{0} 源代码", [fileName])}
      code={source} language={sourceLanguage(fileName)} hasLanguageLabel={false} title={fileName} container="section" width="100%" size="sm" hasLineNumbers hasCopyButton={!truncated}
      endContent={truncated ? <CopyButton text={content} label={t("复制源码")} compact /> : undefined} />
    {truncated && <p className="file-source-truncated">{t("仅显示前 {0} 行，共 {1} 行。", [maxRenderedLines, lines.length])}</p>}
  </SelectionQuote>;
}
