"use client";
import { DropdownMenu, DropdownMenuCheckboxItem } from "@astryxdesign/core/DropdownMenu";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { ContentButton } from "@/components/action-button";
import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Layers, X } from "@/components/action-icons";
import type { ContextReference, Message } from "@/lib/api";
import { readView, updateView } from "@/lib/conversation-view-state";
import { recapAwayMs, recapChanged, recapExcerpt, shouldOfferRecap } from "@/lib/session-recap";
import { orderedMessages } from "@/lib/timeline-order";
import type { RunEvent } from "./tool-timeline";
import { ProjectRulesReceipt } from "./project-rules";
import { useT } from "./i18n";
import { ConversationTools } from "./conversation-presentation";

export function useSessionRecap(storageKey: string, messages: Message[], events: RunEvent[], draft: boolean) {
  const [open, setOpen] = useState(false), [available, setAvailable] = useState(false);
  const [enabled, setEnabled] = useState(() => readView(storageKey).recap.enabled);
  const ordered = useMemo(() => orderedMessages(messages), [messages]);
  const messageId = ordered.at(-1)?.id || "";
  const eventId = useMemo(() => events.reduce((maximum, event) => Math.max(maximum, event.id), 0), [events]);
  const latest = { messageId, eventId };
  const current = useRef({ ...latest, draft });
  useEffect(() => { current.current = { messageId, eventId, draft }; }, [eventId, messageId, draft]);
  useEffect(() => {
    let away = false;
    const leave = () => {
      if (away) return;
      away = true;
      updateView(storageKey, { recap: { ...readView(storageKey).recap, seenAt: Date.now(), eventId: current.current.eventId, messageId: current.current.messageId } });
    };
    const arrive = () => {
      away = false;
      const saved = readView(storageKey).recap;
      if (saved.enabled && saved.seenAt > 0 && Date.now() - saved.seenAt >= recapAwayMs && recapChanged(saved, current.current)) setAvailable(true);
      if (shouldOfferRecap(saved, current.current, Date.now(), current.current.draft)) setOpen(true);
    };
    const visibility = () => { if (document.hidden) leave(); else arrive(); };
    const frame = requestAnimationFrame(arrive);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    return () => { cancelAnimationFrame(frame); leave(); document.removeEventListener("visibilitychange", visibility); window.removeEventListener("pagehide", leave); };
  }, [storageKey]);
  const show = () => {
    setOpen(true); setAvailable(false);
    updateView(storageKey, { recap: { ...readView(storageKey).recap, seenAt: Date.now(), ...latest } });
  };
  return { open, available, enabled, show, close: () => {
    if (open || available) updateView(storageKey, { recap: { ...readView(storageKey).recap, seenAt: Date.now(), ...latest } });
    setOpen(false); setAvailable(false);
  }, toggle: (value: boolean) => { setEnabled(value); updateView(storageKey, { recap: { ...readView(storageKey).recap, enabled: value } }); } };
}

export function SessionRecapNotice({ messages, recap, onDismiss, onView }: {
  messages: Message[]; recap: ReturnType<typeof useSessionRecap>; onDismiss: () => void; onView: () => void;
}) {
  const t = useT();
  const lastMessage = orderedMessages(messages).findLast(message =>
    (message.role === "assistant" || message.role === "user") && message.content.trim());
  const excerpt = useMemo(() => recapExcerpt(lastMessage?.content ?? ""), [lastMessage?.content]);
  return <div className="session-recap-notice" role="region" aria-label={t("会话回顾")}
    onKeyDown={event => { if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); onDismiss(); } }}>
    <DropdownMenu placement="above" alignment="start" renderTrigger={trigger =>
      <ContentButton {...trigger} type="button" className="session-recap-label" title={t("自动回顾")}>{t("会话回顾")}</ContentButton>}>
      <DropdownMenuCheckboxItem label={t("自动回顾")} value={recap.enabled} onChange={recap.toggle} hasCloseOnSelect />
    </DropdownMenu>
    {lastMessage && !excerpt
      ? <ContentButton type="button" className="session-recap-view" onClick={() => { onDismiss(); onView(); }}>
          {lastMessage.role === "assistant" ? t("查看最新回复") : t("查看会话")}
        </ContentButton>
      : <span className="session-recap-excerpt">{excerpt || t("暂无可回顾的消息")}</span>}
    <ContentButton type="button" className="session-recap-close" aria-label={t("关闭回顾")} onClick={onDismiss}><X size={14} aria-hidden /></ContentButton>
  </div>;
}

export function SessionAwareness({ messages, events, references, attachmentNames, fileReference, recap, working }: {
  messages: Message[]; events: RunEvent[]; references: ContextReference[]; attachmentNames: string[]; fileReference: string | null;
  recap: ReturnType<typeof useSessionRecap>; working: boolean;
}) {
  const t = useT(), [contextOpen, setContextOpen] = useState(false);
  const recapButton = useRef<HTMLButtonElement>(null), contextButton = useRef<HTMLButtonElement>(null);
  const restoreToolsFocus = (fallback: HTMLButtonElement | null) => {
    const menu = document.querySelector<HTMLButtonElement>(".conversation-options-button");
    (menu || fallback)?.focus({ preventScroll: true });
  };
  const closeContext = () => { setContextOpen(false); restoreToolsFocus(contextButton.current); };
  const ordered = useMemo(() => orderedMessages(messages), [messages]);
  const metadata = ordered.findLast(message => message.role === "user")?.metadata;
  const materials = (metadata?.contexts?.length || 0) + (metadata?.conversations?.length || 0) + (metadata?.skills?.length || 0) + (metadata?.attachments?.length || 0) + Number(Boolean(metadata?.project_rules?.content));
  const compacted = events.findLast(event => event.type.startsWith("CONTEXT_COMPACT"));
  return <>
    <ConversationTools><div className="session-awareness-tools">
      <ContentButton ref={recapButton} type="button" onClick={() => { setContextOpen(false); if (recap.open) recap.close(); else recap.show(); }} aria-expanded={recap.open} title={recap.available ? t("离开后有新进展") : "/recap"}><BookOpen /><span>{t("会话回顾")}</span>{recap.available ? <i aria-hidden="true" /> : null}</ContentButton>
      <ContentButton ref={contextButton} type="button" aria-label={t("上下文概览")} onClick={() => { recap.close(); setContextOpen(value => !value); }} aria-expanded={contextOpen}><Layers /><span>{t("上下文概览")}</span>{materials + references.length + attachmentNames.length + Number(Boolean(fileReference)) > 0 ? <small aria-hidden="true">{materials + references.length + attachmentNames.length + Number(Boolean(fileReference))}</small> : null}</ContentButton>
    </div></ConversationTools>
    {contextOpen ? <section className="session-awareness" aria-label={t("会话导航")}>
    <section className="session-context" onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeContext(); } }} aria-label={t("上下文概览")}>
      <header><strong>{t("上下文概览")}</strong><ContentButton type="button" aria-label={t("关闭上下文概览")} onClick={closeContext}><X /></ContentButton></header>
      <p className="recap-note">{t("这里只展示已受理材料与整理事件，不是完整模型请求。")}</p>
      <h3>{t("最近消息的材料")}</h3>
      <ul>{metadata?.contexts?.map(entry => <li key={entry.id}><Collapsible defaultIsOpen={false} trigger={`@${entry.title} · v${entry.version}`}><pre>{entry.content}</pre></Collapsible></li>)}{metadata?.conversations?.map(entry => <li key={entry.id}>@{entry.title} · {t("会话引用 · 截至消息序号 {0}", [entry.max_seq])}</li>)}{metadata?.skills?.map(entry => <li key={entry.id}>Skill · {entry.name} · v{entry.version}</li>)}{metadata?.attachments?.map(entry => <li key={entry.id}>{entry.original_name}</li>)}</ul>
      <ProjectRulesReceipt rules={metadata?.project_rules} />
      {!materials ? <p className="recap-note">{t("没有附加材料")}</p> : null}
      <h3>{t("待发送的材料")}</h3><ul>{references.map(entry => <li key={`${entry.type}:${entry.id}`}>@{entry.title}</li>)}{attachmentNames.map((name, index) => <li key={`${name}:${index}`}>{name}</li>)}{fileReference ? <li>{fileReference}</li> : null}</ul>
      <p className="recap-note">{t("引用不等于已读取；Skill 的实际加载与文件读取请查看执行过程。")}</p>
      {compacted ? <p>{t(compacted.type === "CONTEXT_COMPACTED" ? "历史已整理，继续任务" : compacted.type === "CONTEXT_COMPACTING" ? working ? "正在整理历史上下文" : "上下文整理已中断" : "保留原上下文，继续检查")}</p> : null}
    </section>
  </section> : null}</>;
}
