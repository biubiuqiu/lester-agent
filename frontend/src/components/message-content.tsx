"use client";
import { Popover } from "@astryxdesign/core/Popover";
import { ContentButton } from "@/components/action-button";
import { useT } from "@/components/i18n";


import { memo, type RefObject } from "react";
import { chartPlugins, streamingChartPlugins } from "./openui-chart";
import { Copy } from "lucide-react";
import { Markdown, type MarkdownComponents } from "@astryxdesign/core/Markdown";
import { useOptionalFileWorkspace } from "./file-workspace";
import { relativeFilePath } from "@/lib/file-inventory";
import { CopyButton } from "./copy-button";
import { SelectionQuote } from "./selection-quote";

export const MessageContent = memo(function MessageContent({ content, fullWidth = false, charts = false, linkFiles = false, contentRef, quoteSource, isStreaming = false }: { content: string; fullWidth?: boolean; charts?: boolean; isStreaming?: boolean; linkFiles?: boolean; contentRef?: RefObject<HTMLDivElement | null>; quoteSource?: string }) {
  const t = useT();
  const workspace = useOptionalFileWorkspace();
  const components: MarkdownComponents = {
    link: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
    ...(linkFiles && workspace ? {
      inlineCode: ({ children }: { children: string }) => {
        const path = relativeFilePath(workspace.conversationId, children);
        const file = path && workspace.files.find(item => item.path === path);
        return file ? <ContentButton type="button" className="message-file-link" aria-label={t("查看文件 {0}", [file.name])} onClick={() => workspace.open(file)}><code>{children}</code></ContentButton> : <code>{children}</code>;
      },
    } : {}),
  };
  return <SelectionQuote enabled={Boolean(quoteSource)} source={quoteSource || t("引用回答")}>
    <Markdown contentWidth={fullWidth ? "100%" : undefined} plugins={charts ? (isStreaming ? streamingChartPlugins : chartPlugins) : undefined} isStreaming={isStreaming} ref={contentRef} components={components} density="compact">{content}</Markdown>
  </SelectionQuote>;
});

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
    <Popover placement="above" label={t("复制回答")} width={230} padding={2} isModal={false} hasCloseButton={false}
      content={<div className="message-copy-options">
        <CopyButton text={content} label={t("复制回答")} />
        <CopyButton text={content} html={formattedHTML} label={t("保留格式复制")} />
      </div>}>
      <ContentButton type="button" className="content-copy" aria-label={label} title={label}><Copy size={14} aria-hidden="true" /></ContentButton>
    </Popover>
  </div>;
}
