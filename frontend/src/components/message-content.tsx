"use client";
import { Popover } from "@astryxdesign/core/Popover";
import { ContentButton } from "@/components/action-button";
import { useT } from "@/components/i18n";
import { memo, useEffect, useState, type RefObject } from "react";
import { chartPlugins, streamingChartPlugins } from "./openui-chart";
import { useReplyReveal } from "./streaming-markdown";
import { Check, ChevronDown, CornerDownRight } from "@/components/action-icons";
import { Markdown, type MarkdownComponents } from "@astryxdesign/core/Markdown";
import { useOptionalFileWorkspace } from "./file-workspace";
import { relativeFilePath } from "@/lib/file-inventory";
import { CopyButton } from "./copy-button";
import { SelectionQuote } from "./selection-quote";
import "./message-actions.css";

const proseComponents: MarkdownComponents = {
  link: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
};

export const MessageContent = memo(function MessageContent({ content, fullWidth = false, charts = false, linkFiles = false, contentRef, quoteSource, isStreaming = false }: { content: string; fullWidth?: boolean; charts?: boolean; isStreaming?: boolean; linkFiles?: boolean; contentRef?: RefObject<HTMLDivElement | null>; quoteSource?: string }) {
  const t = useT();
  const workspace = useOptionalFileWorkspace();
  const components: MarkdownComponents = linkFiles && workspace ? {
    ...proseComponents,
    inlineCode: ({ children }: { children: string }) => {
      const path = relativeFilePath(workspace.conversationId, children);
      const file = path && workspace.files.find(item => item.path === path);
      return file ? <ContentButton type="button" className="message-file-link" aria-label={t("查看文件 {0}", [file.name])} onClick={() => workspace.open(file)}><code>{children}</code></ContentButton> : <code>{children}</code>;
    },
  } : proseComponents;
  const reveal = useReplyReveal(content, isStreaming);
  return <SelectionQuote enabled={Boolean(quoteSource)} source={quoteSource || t("引用回答")}>
    <Markdown {...reveal} contentWidth={fullWidth ? "100%" : undefined} plugins={charts ? (isStreaming ? streamingChartPlugins : chartPlugins) : undefined}
      ref={contentRef} components={components} density="compact" />
  </SelectionQuote>;
});

export function UserMessageActions({ content, onReuse }: { content: string; onReuse?: (text: string) => void }) {
  const t = useT();
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    if (!restored) return;
    const timer = setTimeout(() => setRestored(false), 1800);
    return () => clearTimeout(timer);
  }, [restored]);

  return <div className="message-actions" data-copy-exclude="true" data-restored={restored || undefined}>
    <CopyButton compact text={content} label={t("复制消息")} />
    {onReuse && <>
      <ContentButton type="button" className="content-copy" aria-label={t("将文字放回草稿")}
        title={restored ? t("已放回草稿") : t("将文字放回草稿")}
        onClick={() => { onReuse(content); setRestored(true); }}>
        {restored ? <Check size={15} aria-hidden /> : <CornerDownRight size={15} aria-hidden />}
      </ContentButton>
      <span className="interaction-sr-only" role="status">{restored ? t("已放回草稿") : ""}</span>
    </>}
  </div>;
}

export function MessageCopyActions({ content, contentRef }: { content: string; contentRef: RefObject<HTMLDivElement | null> }) {
  function formattedHTML() {
    const copy = contentRef.current?.cloneNode(true) as HTMLElement | undefined;
    if (!copy) throw new Error("Content unavailable");
    copy.querySelectorAll("[data-copy-exclude], [role=tooltip], .astryx-code-block-header").forEach(node => node.remove());
    copy.querySelectorAll("button").forEach(node => node.replaceWith(...node.childNodes));
    return copy.innerHTML;
  }
  const t = useT();
  const label = t("复制选项");
  return <div className="message-actions" data-copy-exclude="true">
    <CopyButton compact text={content} label={t("复制回答")} />
    <Popover placement="above" label={label} width={230} padding={2} isModal={false} hasCloseButton={false}
      content={<div className="message-copy-options">
        <CopyButton text={content} label={t("复制回答")} />
        <CopyButton text={content} html={formattedHTML} label={t("保留格式复制")} />
      </div>}>
      <ContentButton type="button" className="content-copy message-copy-toggle" aria-label={label} title={label}><ChevronDown size={13} aria-hidden /></ContentButton>
    </Popover>
  </div>;
}
