"use client";

import { ContentButton } from "@/components/action-button";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { ChatComposer, ChatComposerDrawer } from "@astryxdesign/core/Chat";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import Link from "next/link";
import { AtSign, Paperclip, X } from "lucide-react";
import { ProductGlyph } from "./product-glyph";
import { useT } from "./i18n";
import { usePopover } from "@astryxdesign/core/Popover";
import { Item } from "@astryxdesign/core/Item";
import { Badge } from "@astryxdesign/core/Badge";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { ChatDraftInput } from "./chat-draft-input";
import { Button } from "@astryxdesign/core/Button";
import { SpeechComposer } from "./speech-input";
import type { ContextReference, MentionItem, ReferenceType } from "@/lib/api";
import { inspectMention, parseMentionQuery, referenceKey, referenceType, searchMentions, type MentionPreview } from "@/lib/mentions";
import { readView, updateView } from "@/lib/conversation-view-state";

export function useContextReferences(key: string) {
  const [references, setReferences] = useState<ContextReference[]>(() => readView(key).contexts);
  function change(next: ContextReference[]) { updateView(key, { contexts: next }); setReferences(next); }
  return [references, change] as const;
}

type Props = {
  disabled?: boolean; autoFocus?: boolean; placeholder?: string; "aria-label": string; maxLength?: number;
  onFiles?: (files: File[]) => void; sendButton: ReactNode;
  value: string; onText: (text: string) => void; references: ContextReference[]; onReferences: (items: ContextReference[]) => void;
  inputRef?: RefObject<HTMLDivElement | null>; attachments?: ReactNode; tools?: ReactNode; menuTools?: ReactNode; onUpload?: () => void; conversationId?: string; draftKey: string;
};
const kinds = ["all", "context", "conversation", "skill"] as const;
const kindLabels = { all: "全部", context: "上下文", conversation: "会话", skill: "Skill" };
function ReferenceIcon({ kind }: { kind: ReferenceType }) {
  return <ProductGlyph kind={kind === "conversation" ? "conversation" : kind === "skill" ? "skill" : "context"} size={13} />;
}

export function ContextInput({ value, onText, references, onReferences, inputRef, sendButton, attachments, tools, menuTools, onUpload, conversationId, draftKey, ...props }: Props) {
  const t = useT();
  const listId = useId();
  const anchor = useRef<HTMLDivElement>(null), chips = useRef<HTMLDivElement>(null);
  const ownRef = useRef<HTMLDivElement>(null), input = inputRef || ownRef;
  const previewAnchor = useRef<HTMLButtonElement | null>(null);
  const [previewReference, setPreviewReference] = useState<ContextReference | null>(null);
  const [preview, setPreview] = useState<MentionPreview | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false), [previewRetry, setPreviewRetry] = useState(0);
  const [query, setQuery] = useState<string | null>(null);
  const [kind, setKind] = useState<ReferenceType | "all">("all");
  const [result, setResult] = useState<{ key: string; items: MentionItem[]; error: string }>({ key: "", items: [], error: "" });
  const [selectionError, setSelectionError] = useState("");
  const [index, setIndex] = useState(0), [retry, setRetry] = useState(0);
  const mention = useRef<{ start: number; end: number } | null>(null);
  const open = query !== null;
  const key = JSON.stringify([kind, query, conversationId, retry]);
  const loading = result.key !== key;
  const error = selectionError || (result.key === key ? result.error : "");
  const matches = result.key === key ? result.items.filter(item => !references.some(reference => referenceKey(reference) === referenceKey(item))) : [];

  const clearQuery = useCallback(() => setQuery(null), [setQuery]);
  const clearPreview = useCallback(() => setPreviewReference(null), []);
  const pickerLayer = usePopover({
    anchorRef: anchor, role: "none", isModal: false, hasAutoFocus: false, hasCloseButton: false,
    padding: 2, onHide: clearQuery,
  });
  const previewLayer = usePopover({
    anchorRef: previewAnchor, dialogLabel: previewReference ? previewName(previewReference, t) : t("添加引用"),
    isModal: false, hasCloseButton: false, padding: 3, onHide: clearPreview,
  });

  function closePicker() {
    pickerLayer.hide();
    clearQuery();
  }
  function closePreview() {
    if (previewLayer.isOpen) previewLayer.hide();
    clearPreview();
  }

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchMentions(kind, query || "", conversationId, controller.signal)
        .then(data => { if (!controller.signal.aborted) setResult({ key, items: data.items, error: "" }); })
        .catch(reason => { if (!controller.signal.aborted) setResult({ key, items: [], error: reason instanceof Error ? reason.message : "引用对象加载失败，请重试。" }); });
    }, 120);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, key, kind, query, conversationId]);
  useEffect(() => {
    if (open) document.getElementById(`${listId}-${index}`)?.scrollIntoView({ block: "nearest" });
  }, [open, index, key, result, listId]);
  useEffect(() => {
    if (!previewReference) return;
    const controller = new AbortController();
    inspectMention(previewReference, controller.signal)
      .then(data => { if (!controller.signal.aborted) setPreview(data); })
      .catch(reason => { if (!controller.signal.aborted) setPreviewError(reason instanceof Error ? reason.message : "引用对象已不可用，请移除后重新选择。"); })
      .finally(() => { if (!controller.signal.aborted) setPreviewLoading(false); });
    return () => controller.abort();
  }, [previewReference, previewRetry]);

  function removeReference(item: ContextReference) {
    if (props.disabled) return;
    const position = references.findIndex(reference => referenceKey(reference) === referenceKey(item));
    const next = references.filter(reference => referenceKey(reference) !== referenceKey(item));
    onReferences(next); closePreview();
    requestAnimationFrame(() => {
      const target = chips.current?.querySelectorAll<HTMLButtonElement>(".context-chip-preview")[Math.min(position, next.length - 1)];
      if (target) target.focus(); else input.current?.focus();
    });
  }
  function track(text: string, caret: number) {
    const match = /(?:^|\s)@([^\n@]{0,120})$/.exec(text.slice(0, caret));
    mention.current = match ? { start: caret - match[1].length - 1, end: caret } : null;
    if (match) {
      const parsed = parseMentionQuery(match[1]);
      if (!open) { setResult({ key: "", items: [], error: "" }); setKind(parsed.kind || "all"); }
      else if (parsed.kind) setKind(parsed.kind);
      setQuery(parsed.query); closePreview();
      if (!pickerLayer.isOpen) pickerLayer.show({ skipAutoFocus: true });
    } else closePicker();
    setIndex(0); setSelectionError("");
  }
  function caretOffset() {
    const editor = input.current;
    const selection = window.getSelection();
    if (!editor || !selection?.focusNode || !editor.contains(selection.focusNode)) return null;
    const prefix = document.createRange();
    prefix.setStart(editor, 0);
    prefix.setEnd(selection.focusNode, selection.focusOffset);
    return editableTextLength(prefix.cloneContents());
  }
  function trackCaret() {
    const caret = caretOffset();
    if (caret !== null) track(value, caret);
  }
  function choose(item: MentionItem) {
    if (references.length >= 8) { setSelectionError("每条消息最多引用 8 个对象"); return; }
    onReferences([...references, { type: item.type, id: item.id, title: item.title }]);
    const range = mention.current;
    const caret = range?.start;
    if (range) onText(value.slice(0, range.start) + value.slice(range.end));
    closePicker(); mention.current = null;
    requestAnimationFrame(() => { input.current?.focus(); if (caret !== undefined && input.current?.firstChild?.nodeType === Node.TEXT_NODE) {
      window.getSelection()?.collapse(input.current.firstChild, Math.min(caret, input.current.firstChild.textContent?.length ?? 0));
    } });
  }
  const previewKind = previewReference ? referenceType(previewReference) : "context";


  return <div className="context-input" ref={anchor}>
    {previewLayer.render(previewReference && <div className="context-reference-preview">
      <header><strong>{preview?.title || previewReference.title}</strong><ContentButton type="button" aria-label={t("关闭引用预览")} onClick={closePreview}><X size={15} /></ContentButton></header>
      {previewLoading ? <p role="status">{t("正在加载…")}</p> : previewError ? <p role="alert">{t(previewError)}<ContentButton type="button" onClick={() => { setPreviewLoading(true); setPreviewError(""); setPreviewRetry(value => value + 1); }}>{t("重试")}</ContentButton></p> : preview ? <>
        {preview.version ? <small>{t("当前版本 · v{0}", [preview.version])}</small> : null}
        {preview.description ? <p>{preview.source === "builtin" ? t(preview.description) : preview.description}</p> : null}
        {preview.content !== undefined ? <CodeBlock code={preview.content} size="sm" width="100%" isWrapped hasLanguageLabel={false} hasLineNumbers={false} hasCopyButton={false} maxHeight={170} /> : null}
        {preview.messages ? <div className="reference-conversation-preview" tabIndex={0}>{preview.messages.length ? preview.messages.map((message, i) => <section key={i}><small>{message.role === "user" ? t("用户") : "Agent"}</small><p>{message.content}</p></section>) : <p>{t("这个会话还没有可引用的消息。")}</p>}</div> : null}
        <small>{previewKind === "context" ? t("发送时使用当前内容；历史消息中的引用保持原样。") : previewKind === "conversation" ? t("预览最多 5 条消息，较长内容会截断。发送后，Agent 可按需读取截至引用时的会话文字；不会自动读取原会话文件。") : t("发送后将尚未安装的 Skill 添加到当前会话，Agent 加载说明后使用。")}</small>
        {previewKind === "conversation" ? <Link href={`/app/c/${encodeURIComponent(previewReference.id)}`} target="_blank" rel="noopener noreferrer">{t("打开原会话")}</Link> : null}
      </> : null}
    </div>, { placement: "above", alignment: "start", offset: 8, style: { width: "min(440px, calc(100vw - 16px))" } })}
    {pickerLayer.render(open && <div className="context-picker mention-picker">
      <header><strong>{t("添加引用")}</strong><ContentButton type="button" aria-label={t("关闭引用选择")} onClick={closePicker}><X size={14} /></ContentButton></header>
      <SegmentedControl className="mention-categories" label={t("引用类型")} size="sm" layout="fill" value={kind} onChange={value => {
        const next = kinds.find(item => item === value);
        if (!next) return;
        setKind(next); setIndex(0); setSelectionError(""); input.current?.focus();
      }}>{kinds.map(item => <SegmentedControlItem key={item} value={item} label={t(kindLabels[item])} />)}</SegmentedControl>
      {error ? <p role="alert">{t(error)}<ContentButton type="button" onClick={() => { setSelectionError(""); setRetry(value => value + 1); }}>{t("重试")}</ContentButton></p> : loading ? <p role="status">{t("正在加载…")}</p> : <div id={listId} role="listbox" aria-label={t("引用对象")}>{matches.map((item, i) => <Item role="option" id={`${listId}-${i}`} key={referenceKey(item)} isSelected={i === index}
        label={item.title} description={item.source === "builtin" ? t(item.description) : item.description || t("无简介")}
        startContent={<ReferenceIcon kind={item.type} />} endContent={<Badge label={t(kindLabels[item.type])} variant="neutral" />}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(item)} />)}</div>}
      {!loading && !error && !matches.length ? <p>{t("没有匹配的可选对象，换个名称或类型试试。")}</p> : null}
      <footer><small>{t("输入 @名称 搜索 · ↑↓ 选择 · Enter 引用 · Esc 关闭")}</small><Link href={kind === "conversation" ? "/app" : kind === "skill" ? "/app/settings/skills" : "/app/contexts"}>{kind === "conversation" ? t("查看会话") : kind === "skill" ? t("管理 Skill") : t("管理词条")}</Link></footer>
    </div>, { placement: "above", alignment: "start", offset: 8, style: { width: "min(400px, anchor-size(width, 400px), calc(100vw - 16px))" } })}
    <ChatComposer
      drawer={attachments || references.length ? <ChatComposerDrawer>
        {attachments}
        {references.length ? <div className="context-references" ref={chips}>{references.map(item => <span key={referenceKey(item)} data-reference-type={referenceType(item)} onKeyDown={event => {
      if ((event.key === "Delete" || event.key === "Backspace") && !props.disabled) { event.preventDefault(); removeReference(item); }
    }}><ContentButton type="button" className="context-chip-preview" aria-label={previewName(item, t)} aria-expanded={previewReference ? referenceKey(previewReference) === referenceKey(item) : false} onClick={event => {
      const closing = previewReference && referenceKey(previewReference) === referenceKey(item);
      if (closing) { closePreview(); return; }
      closePicker();
      previewAnchor.current = event.currentTarget;
      setPreview(null); setPreviewError(""); setPreviewLoading(true); setPreviewReference(item);
      previewLayer.show();
    }}><ReferenceIcon kind={referenceType(item)} /><span>@{item.title}</span></ContentButton><ContentButton type="button" disabled={props.disabled} aria-label={t("移除引用 {0}", [item.title])} onClick={() => removeReference(item)}><X size={12} /></ContentButton></span>)}</div> : null}
      </ChatComposerDrawer> : undefined}
      value={value} onChange={onText} onSubmit={() => input.current?.closest("form")?.requestSubmit()} sendButton={sendButton}
      headerActions={<>
        <Button type="button" size="sm" variant="ghost" isIconOnly label={t("@ 添加引用")} icon={<AtSign size={16} />} isDisabled={props.disabled}
          {...pickerLayer.triggerProps} onClick={() => {
            mention.current = null; closePreview(); setKind("all"); setQuery(""); setIndex(0); setSelectionError("");
            input.current?.focus();
            pickerLayer.show({ skipAutoFocus: true });
          }} />
        {onUpload && <Button type="button" size="sm" variant="ghost" isIconOnly label={t("添加附件")} icon={<Paperclip size={16} />} onClick={onUpload} isDisabled={props.disabled} />}
        {menuTools}
      </>}
      input={<ChatDraftInput editorRef={input} label={props["aria-label"]} autoFocus={props.autoFocus} placeholder={props.placeholder}
        isDisabled={props.disabled} maxLength={props.maxLength} value={value} onFiles={props.onFiles}
        onFocus={closePreview} onClick={trackCaret} onKeyUp={event => {
          if (!event.nativeEvent.isComposing && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) trackCaret();
        }} onChange={next => {
          onText(next);
          track(next, caretOffset() ?? next.length);
        }} onKeyDown={event => {
      if (event.nativeEvent.isComposing) return;
      // A held confirmation key must not submit a restored composer draft.
      if (event.key === "Enter" && !event.shiftKey && event.repeat) { event.preventDefault(); return; }
      if (event.key === "Backspace" && !value && references.length && !open) { event.preventDefault(); chips.current?.querySelectorAll<HTMLButtonElement>(".context-chip-preview").item(references.length - 1)?.focus(); return; }
      if (open) {
        if (event.key === "Escape") { event.preventDefault(); closePicker(); return; }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setIndex(current => matches.length ? (current + (event.key === "ArrowDown" ? 1 : matches.length - 1)) % matches.length : 0); return; }
        if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); if (!loading && !error && matches[index]) choose(matches[index]); return; }
      }
    }} />}
    footerActions={<SpeechComposer draftKey={draftKey} inputRef={input} onText={onText} disabled={props.disabled} maxLength={props.maxLength}>{tools}</SpeechComposer>} />
  </div>;
}

function previewName(item: ContextReference, t: ReturnType<typeof useT>) {
  return t(item.type === "conversation" ? "查看会话引用 {0}" : item.type === "skill" ? "查看 Skill 引用 {0}" : "查看上下文 {0}", [item.title]);
}

// Match the chat editor's serialization of text nodes and line breaks.
function editableTextLength(node: Node): number {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent?.length ?? 0;
  if (node instanceof HTMLBRElement) return 1;
  return Array.from(node.childNodes).reduce((length, child) => length + editableTextLength(child), 0);
}
