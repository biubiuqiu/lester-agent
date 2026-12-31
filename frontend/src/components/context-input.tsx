"use client";

import { LoadingStatus } from "@/components/activity-mark";
import { ContentButton } from "@/components/action-button";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { ChatComposer, ChatComposerDrawer } from "@astryxdesign/core/Chat";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Plus, X } from "@/components/action-icons";
import { ProductGlyph, SkillGlyph } from "./product-glyph";
import { useT } from "./i18n";
import { usePopover } from "@astryxdesign/core/Popover";
import { Item } from "@astryxdesign/core/Item";
import { Badge } from "@astryxdesign/core/Badge";
import { FormTextInput } from "./form-field";
import { ChatDraftInput } from "./chat-draft-input";
import { Button } from "@astryxdesign/core/Button";
import { SpeechComposer } from "./speech-input";
import type { ContextReference, MentionItem } from "@/lib/api";
import { inspectMention, mentionAtCaret, type PickerKind, referenceKey, referenceType, searchMentions, type MentionPreview } from "@/lib/mentions";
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
  inputRef?: RefObject<HTMLDivElement | null>; attachments?: ReactNode; tools?: ReactNode; onUpload?: () => void; conversationId?: string; draftKey: string;
};
type PickerPage = "menu" | "all" | PickerKind;
const kindLabels = { conversation: "选择会话", skill: "Skill" };
function ReferenceIcon({ item, size }: { item: ContextReference; size: number }) {
  const kind = referenceType(item);
  return kind === "skill" ? <SkillGlyph slug={item.slug ?? ""} size={size} /> : <ProductGlyph kind={kind} size={size} />;
}

export function ContextInput({ value, onText, references, onReferences, inputRef, sendButton, attachments, tools, onUpload, conversationId, draftKey, ...props }: Props) {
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
  const [resultsHeight, setResultsHeight] = useState<number>();
  const [focusSearch, setFocusSearch] = useState(false);
  const [kind, setKind] = useState<PickerPage>("menu");
  const [result, setResult] = useState<{ key: string; items: MentionItem[]; error: string }>({ key: "", items: [], error: "" });
  const [selectionError, setSelectionError] = useState("");
  const [index, setIndex] = useState(0), [retry, setRetry] = useState(0);
  const mention = useRef<{ start: number; end: number } | null>(null);
  // Cancelling a second @ must not reactivate the first when backspacing.
  const dismissedStarts = useRef(new Set<number>());
  useEffect(() => {
    for (const offset of dismissedStarts.current) {
      if (value[offset] !== "@") dismissedStarts.current.delete(offset);
    }
  }, [value]);
  const open = query !== null;
  const actions = onUpload ? (["upload", "conversation", "skill"] as const) : (["conversation", "skill"] as const);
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
    if (!open || kind === "menu") return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchMentions(kind, query || "", conversationId, controller.signal)
        .then(data => { if (!controller.signal.aborted) setResult({ key, items: data, error: "" }); })
        .catch(reason => { if (!controller.signal.aborted) setResult({ key, items: [], error: reason instanceof Error ? reason.message : "引用对象加载失败，请重试。" }); });
    }, 120);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, key, kind, query, conversationId]);
  useEffect(() => {
    if (!open || kind === "menu") return;
    const option = document.getElementById(`${listId}-${index}`);
    const list = option?.closest<HTMLElement>('[role="listbox"]');
    if (!option || !list) return;
    const bounds = list.getBoundingClientRect(), item = option.getBoundingClientRect();
    if (item.top < bounds.top) list.scrollTop -= bounds.top - item.top;
    else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom;
  }, [open, kind, index, key, result, listId]);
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
  function search(next: string) {
    // Keep the input anchored above the composer as new matches arrive.
    const list = document.getElementById(listId);
    if (list) setResultsHeight(list.offsetHeight);
    setQuery(next);
  }
  function track(text: string, caret: number) {
    const match = mentionAtCaret(text, caret, dismissedStarts.current);
    mention.current = match;
    if (match) {
      if (!open) setResult({ key: "", items: [], error: "" });
      setFocusSearch(false); setKind(match.kind); search(match.query); closePreview();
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
    onReferences([...references, {
      id: item.id, title: item.title, type: item.type,
      ...(item.type === "skill" && item.slug ? { slug: item.slug } : {}),
    }]);
    finishSelection();
  }
  function finishSelection() {
    const range = mention.current;
    const caret = range?.start;
    if (range) onText(value.slice(0, range.start) + value.slice(range.end));
    closePicker(); mention.current = null;
    requestAnimationFrame(() => { input.current?.focus(); if (caret !== undefined && input.current?.firstChild?.nodeType === Node.TEXT_NODE) {
      window.getSelection()?.collapse(input.current.firstChild, Math.min(caret, input.current.firstChild.textContent?.length ?? 0));
    } });
  }
  function navigate(page: PickerPage) {
    setResult({ key: "", items: [], error: "" });
    setFocusSearch(true); setKind(page); setQuery(""); setIndex(0); setSelectionError("");
    if (page === "menu") input.current?.focus();
  }

  function activate(action: "upload" | PickerKind) {
    if (action === "upload") {
      finishSelection();
      onUpload?.();
    } else navigate(action);
  }

  function pickerKey(event: React.KeyboardEvent) {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    if (event.key === "Escape") {
      event.preventDefault();
      if (mention.current) dismissedStarts.current.add(mention.current.start);
      closePicker();
      input.current?.focus();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const count = kind === "menu" ? actions.length : matches.length;
      setIndex(current => count ? (current + (event.key === "ArrowDown" ? 1 : count - 1)) % count : 0);
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (event.repeat) return;
      if (kind === "menu") activate(actions[index]);
      else if (!loading && !error && matches[index]) choose(matches[index]);
    }
  }

  const previewKind = previewReference ? referenceType(previewReference) : "context";


  return <div className="context-input" ref={anchor}
    onDragOver={event => {
      if (!props.onFiles || event.defaultPrevented || !event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = props.disabled ? "none" : "copy";
    }}
    onDrop={event => {
      // Astryx already handles drops inside the editor. Include its toolbar and tray too.
      if (!props.onFiles || event.defaultPrevented || !event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      if (!props.disabled && event.dataTransfer.files.length) props.onFiles(Array.from(event.dataTransfer.files));
    }}>
    {previewLayer.render(previewReference && <div className="context-reference-preview">
      <header><strong>{preview?.title || previewReference.title}</strong><ContentButton type="button" aria-label={t("关闭引用预览")} onClick={closePreview}><X size={15} /></ContentButton></header>
      {previewLoading ? <p><LoadingStatus label={t("正在加载…")} /></p> : previewError ? <p role="alert">{t(previewError)}<ContentButton type="button" onClick={() => { setPreviewLoading(true); setPreviewError(""); setPreviewRetry(value => value + 1); }}>{t("重试")}</ContentButton></p> : preview ? <>
        {preview.version ? <small>{t("当前版本 · v{0}", [preview.version])}</small> : null}
        {preview.description ? <p>{preview.source === "builtin" ? t(preview.description) : preview.description}</p> : null}
        {preview.content !== undefined ? <CodeBlock code={preview.content} size="sm" width="100%" isWrapped hasLanguageLabel={false} hasLineNumbers={false} hasCopyButton={false} maxHeight={170} /> : null}
        {preview.messages ? <div className="reference-conversation-preview" tabIndex={0}>{preview.messages.length ? preview.messages.map((message, i) => <section key={i}><small>{message.role === "user" ? t("用户") : "Agent"}</small><p>{message.content}</p></section>) : <p>{t("这个会话还没有可引用的消息。")}</p>}</div> : null}
        <small>{previewKind === "context" ? t("发送时使用当前内容；历史消息中的引用保持原样。") : previewKind === "conversation" ? t("预览最多 5 条消息，较长内容会截断。发送后，Agent 可按需读取截至引用时的会话文字；不会自动读取原会话文件。") : t("发送后将尚未安装的 Skill 添加到当前会话，Agent 加载说明后使用。")}</small>
        {previewKind === "conversation" ? <Link href={`/app/c/${encodeURIComponent(previewReference.id)}`} target="_blank" rel="noopener noreferrer">{t("打开原会话")}</Link> : null}
      </> : null}
    </div>, { placement: "above", alignment: "start", offset: 8, style: { width: "min(440px, calc(100vw - 16px))" } })}
    {pickerLayer.render(open && <div className="context-picker mention-picker">
      {kind === "menu" ? <div className="mention-actions" role="group" aria-label={t("添加内容")}>
        {actions.map((action, i) => {
          const glyph = action === "upload" ? "file-upload" : action;
          const label = action === "upload" ? t("上传文件") : t(kindLabels[action]);
          return <ContentButton key={action} type="button" aria-label={label} className="mention-action glyph-trigger"
            data-active={i === index} onPointerEnter={() => setIndex(i)} onFocus={() => setIndex(i)}
            onKeyDown={event => {
              if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                event.preventDefault();
                const next = (i + (event.key === "ArrowDown" ? 1 : actions.length - 1)) % actions.length;
                event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(".mention-action")[next]?.focus();
              } else if (event.key === "Escape") pickerKey(event);
            }}
            onClick={() => activate(action)}>
            <ProductGlyph kind={glyph} size={20} /><span>{label}</span>
            {action !== "upload" && <ChevronRight size={14} aria-hidden="true" />}
          </ContentButton>;
        })}
      </div> : <>
        <header>
          <Button type="button" size="sm" variant="ghost" isIconOnly label={t("返回添加菜单")} icon={<ArrowLeft size={16} />} onClick={() => navigate("menu")} />
          {kind === "all" ? <strong>{t("搜索结果")}</strong> :
            <FormTextInput key={kind} size={18} autoFocus={focusSearch} label={t(kindLabels[kind])} isLabelHidden
              placeholder={kind === "conversation" ? t("搜索会话") : t("搜索名称或简介…")}
              value={query ?? ""} maxLength={80} onKeyDown={pickerKey}
              role="combobox" aria-expanded={open} aria-controls={!loading && !error ? listId : undefined}
              aria-activedescendant={!error && matches[index] ? `${listId}-${index}` : undefined}
              onChange={event => { search(event.target.value); setIndex(0); setSelectionError(""); }} />}
        </header>
        {error ? <p role="alert">{t(error)}<ContentButton type="button" onClick={() => { setSelectionError(""); setRetry(value => value + 1); }}>{t("重试")}</ContentButton></p> : loading ? <p style={{ height: result.items.length ? resultsHeight : undefined }}><LoadingStatus label={t("正在加载…")} /></p> : <div id={listId} role="listbox" aria-label={t("引用对象")}>{matches.map((item, i) => <Item role="option" id={`${listId}-${i}`} key={referenceKey(item)} isSelected={i === index}
          label={item.title} description={item.source === "builtin" ? t(item.description) : item.description || undefined}
          startContent={<ReferenceIcon item={item} size={18} />} endContent={kind === "all" ? <Badge label={item.type === "conversation" ? t("会话") : "Skill"} variant="neutral" /> : undefined}
          onMouseDown={event => event.preventDefault()} onClick={() => choose(item)} />)}</div>}
        {!loading && !error && !matches.length ? <p>{t("没有匹配的可选对象，换个名称或类型试试。")}</p> : null}
      </>}
    </div>, { placement: "above", alignment: "start", offset: 8, style: { width: kind === "menu" ? "min(220px, calc(100vw - 16px))" : "min(360px, calc(100vw - 16px))" } })}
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
    }}><ReferenceIcon item={item} size={15} /><span>@{item.title}</span></ContentButton><ContentButton type="button" disabled={props.disabled} aria-label={t("移除引用 {0}", [item.title])} onClick={() => removeReference(item)}><X size={12} /></ContentButton></span>)}</div> : null}
      </ChatComposerDrawer> : undefined}
      value={value} onChange={onText} onSubmit={() => input.current?.closest("form")?.requestSubmit()} sendButton={sendButton}
      input={<ChatDraftInput editorRef={input} label={props["aria-label"]} autoFocus={props.autoFocus} placeholder={props.placeholder}
        isDisabled={props.disabled} maxLength={props.maxLength} value={value} onFiles={props.onFiles}
        onFocus={closePreview} onClick={trackCaret} onKeyUp={event => {
          if (!event.nativeEvent.isComposing && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) trackCaret();
        }} onChange={next => {
          onText(next);
          track(next, caretOffset() ?? next.length);
        }} onKeyDown={event => {
      if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
      // A held confirmation key must not submit a restored composer draft.
      if (event.key === "Enter" && !event.shiftKey && event.repeat) { event.preventDefault(); return; }
      if (event.key === "Backspace" && !value && references.length && !open) { event.preventDefault(); chips.current?.querySelectorAll<HTMLButtonElement>(".context-chip-preview").item(references.length - 1)?.focus(); return; }
      if (open) pickerKey(event);
    }} />}
    footerActions={<SpeechComposer draftKey={draftKey} inputRef={input} onText={onText} disabled={props.disabled} maxLength={props.maxLength}
      leading={<Button type="button" size="sm" variant="ghost" isIconOnly label={t("添加内容")} className="composer-attach" icon={<Plus size={19} />} isDisabled={props.disabled}
        {...pickerLayer.triggerProps} onClick={() => {
          if (open) { closePicker(); return; }
          mention.current = null; closePreview(); navigate("menu");
          pickerLayer.show({ skipAutoFocus: true });
        }} />}>{tools}</SpeechComposer>} />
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
