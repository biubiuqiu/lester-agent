"use client";

import { FormTextInput } from "@/components/form-field";
import { ContentButton } from "@/components/action-button";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CornerDownLeft, Search } from "@/components/action-icons";
import type { Conversation, Project } from "@/lib/api";
import { useI18n, useT } from "./i18n";
import { ConversationRunMark, type UnreadRunResult } from "./run-awareness";

export function RecentConversationList({ conversations, projects, currentId, unread, onOpen }: { conversations: Conversation[]; projects: Project[]; currentId?: string; unread: Record<string, UnreadRunResult>; onOpen: (id: string) => void }) {
  const t = useT(), { locale } = useI18n();
  const [query, setQuery] = useState(""), [limit, setLimit] = useState(20);
  const [candidate, setCandidate] = useState<string>();
  const listId = useId(), scroll = useRef<HTMLDivElement>(null);
  const projectNames = useMemo(() => new Map(projects.map(project => [project.id, project.name])), [projects]);
  const recent = useMemo(() => conversations.toSorted((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at) || a.id.localeCompare(b.id)), [conversations]);
  const search = query.trim().toLocaleLowerCase();
  const matches = (conversation: Conversation, term: string) =>
    `${conversation.title}\n${projectNames.get(conversation.project_id) ?? ""}`.toLocaleLowerCase().includes(term);
  const items = search ? recent.filter(item => matches(item, search)) : recent;
  // Follow an explicit target by identity, even if a live run changes the sort order.
  const index = candidate ? items.findIndex(item => item.id === candidate) : -1;
  const active = index >= 0 && index < limit ? `${listId}-${index}` : undefined;
  function filter(value: string) {
    const term = value.trim().toLocaleLowerCase();
    setQuery(value);
    setLimit(20);
    setCandidate(term ? recent.find(item => matches(item, term))?.id : undefined);
    if (scroll.current) scroll.current.scrollTop = 0;
  }
  useLayoutEffect(() => {
    if (active) document.getElementById(active)?.scrollIntoView({ block: "nearest" });
  }, [active]);
  const formatter = useMemo(() => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }), [locale]);
  return <>
    <FormTextInput className="recent-conversation-search" startIcon={<Search size={16} aria-hidden="true" />} label={t("搜索会话或项目")} isLabelHidden type="search" value={query}
      aria-controls={listId} aria-activedescendant={active}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
        if (event.key === "Escape" && query) {
          event.preventDefault(); event.stopPropagation(); filter("");
        }
        if (event.key === "Enter" && !event.repeat && active) {
          event.preventDefault(); onOpen(items[index].id);
        }
        if ((event.key === "ArrowDown" || event.key === "ArrowUp") && items.length) {
          event.preventDefault();
          const next = event.key === "ArrowDown" ? Math.min(index + 1, items.length - 1) : Math.max(index - 1, search ? 0 : -1);
          if (next >= limit) setLimit(limit + 20);
          setCandidate(items[next]?.id);
        }
      }} onChange={event => filter(event.target.value)} placeholder={t("搜索会话或项目")} />
    <div ref={scroll} className="recent-conversation-scroll">
      <ul id={listId} className="recent-conversation-list" aria-label={t("最近会话")}>
        {items.slice(0, limit).map((conversation, i) => <li key={conversation.id}>
          <ContentButton type="button" id={`${listId}-${i}`} className="recent-conversation-row" data-candidate={i === index || undefined} aria-current={conversation.id === currentId ? "page" : undefined} onClick={() => onOpen(conversation.id)}
            onKeyDown={event => {
              if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
              event.preventDefault();
              const row = event.currentTarget.closest("li");
              const sibling = event.key === "ArrowDown" ? row?.nextElementSibling : row?.previousElementSibling;
              if (sibling) sibling.querySelector("button")?.focus();
              else if (event.key === "ArrowUp") row?.closest(".recent-conversations-dialog")?.querySelector<HTMLInputElement>("input[type=search]")?.focus();
            }}>
            <span className="recent-conversation-identity"><strong title={conversation.title}>{conversation.title}</strong><small title={projectNames.get(conversation.project_id)}>{projectNames.get(conversation.project_id) ?? t("项目不可用")}</small></span>
            <span className="recent-conversation-meta"><ConversationRunMark status={conversation.run_status} unread={unread[conversation.id]} /><time dateTime={conversation.updated_at}>{formatter.format(new Date(conversation.updated_at))}</time><CornerDownLeft size={15} className="recent-return" aria-hidden="true" /></span>
          </ContentButton>
        </li>)}
      </ul>
      {!items.length ? <p className="recent-conversation-empty" role="status">{t(query.trim() ? "没有找到匹配的会话" : "还没有会话，发送一个目标开始吧。")}</p> : null}
      {items.length > limit ? <ContentButton type="button" className="cloud-task-more" onClick={() => setLimit(value => value + 20)}>{t("显示更多会话")}</ContentButton> : null}
    </div>
  </>;
}
