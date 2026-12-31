"use client";

import { ChatComposerInput, ChatSendButton, type ChatSendButtonProps, type ChatComposerInputProps } from "@astryxdesign/core/Chat";
import { useCallback, useRef, type RefObject } from "react";
import { ArrowUp, Square } from "@/components/action-icons";
import { PendingSlot } from "./activity-mark";
import { submitOnEnter } from "./composer-keyboard";

// The public input ref points to the wrapper. Lester restores focus and the
// mention caret on the editable itself when a draft or conversation changes.
export function ChatDraftInput({ editorRef, autoFocus, maxLength, value, onChange, onKeyDown, ...props }:
  ChatComposerInputProps & { editorRef?: RefObject<HTMLDivElement | null>; autoFocus?: boolean; maxLength?: number }) {
  const editable = useRef<HTMLDivElement | null>(null);
  const attach = useCallback((root: HTMLDivElement | null) => {
    const editor = root?.querySelector<HTMLDivElement>("[contenteditable]") ?? null;
    editable.current = editor;
    if (editorRef) editorRef.current = editor;
    if (autoFocus && !window.matchMedia("(pointer: coarse)").matches) editor?.focus({ preventScroll: true });
  }, [editorRef, autoFocus]);
  return <ChatComposerInput {...props} ref={attach} value={value} pasteAsToken={false}
    onChange={text => {
      const next = maxLength ? text.slice(0, maxLength) : text;
      if (next !== text && editable.current) {
        editable.current.textContent = next;
        const range = document.createRange();
        range.selectNodeContents(editable.current);
        range.collapse(false);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      onChange?.(next);
    }}
    onKeyDown={event => {
      onKeyDown?.(event);
      if (!event.defaultPrevented) submitOnEnter(event);
    }} />;
}

// Keep drafts until the server acknowledges a send. The form also handles
// attachment-only sends and the queue action during an active run.
export function DraftSendButton({ disabled = false, pending = false, ...props }: ChatSendButtonProps & {
  disabled?: boolean;
  pending?: boolean;
}) {
  const native = { label: props["aria-label"], type: props.isStopShown ? "button" as const : "submit" as const, disabled };
  const sendIcon = props.sendIcon ?? <ArrowUp size={16} strokeWidth={2.25} />;
  const stopIcon = <Square size={12} fill="currentColor" />;
  const stopping = props["aria-busy"] === true || props["aria-busy"] === "true";
  return <ChatSendButton {...props} {...native} isDisabled={disabled} aria-busy={pending || props["aria-busy"] || undefined}
    stopIcon={stopping ? <PendingSlot>{stopIcon}</PendingSlot> : stopIcon}
    sendIcon={pending ? <PendingSlot>{sendIcon}</PendingSlot> : sendIcon} onSend={() => {}} />;
}
