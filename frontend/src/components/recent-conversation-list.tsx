"use client";

import { FormTextInput } from "@/components/form-field";
import { ContentButton } from "@/components/action-button";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Conversation, Project } from "@/lib/api";
import { useI18n, useT } from "./i18n";
import { ConversationRunMark, type UnreadRunResult } from "./run-awareness";

export function RecentConversationList({ conversations, projects, currentId, unread, onOpen }: { conversations: Conversation[]; projects: Project[]; currentId?: string; unread: Record<string, UnreadRunResult>; onOpen: (id: string) => void }) {
  const t = useT(), { locale } = useI18n();
  const [query, setQuery] = useState(""), [limit, setLimit] = useState(20);
  const projectNames = useMemo(() => new Map(projects.map(project => [project.id, project.name])), [projects]);
  const items = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return conversations.filter(conversation => !search || `${conversation.title}\n${projectNames.get(conversation.project_id) ?? ""}`.toLocaleLowerCase().includes(search))
      .toSorted((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at) || a.id.localeCompare(b.id));
  }, [conversations, projectNames, query]);
  const formatter = useMemo(() => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }), [locale]);
  return <>
    <FormTextInput className="recent-conversation-search" startIcon={<Search size={16} aria-hidden="true" />} label={t("搜索会话或项目")} isLabelHidden type="search" value={query}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
        if (event.key === "Escape" && query) {
          event.preventDefault(); event.stopPropagation(); setQuery(""); setLimit(20);
        }
        if (event.key === "Enter" && !event.repeat && query.trim() && items.length) {
          event.preventDefault(); onOpen(items[0].id);
        }
        if (event.key === "ArrowDown" && items.length) {
          event.preventDefault();
          event.currentTarget.closest(".recent-conversations-dialog")?.querySelector<HTMLButtonElement>(".recent-conversation-row")?.focus();
        }
      }} onChange={event => { setQuery(event.target.value); setLimit(20); }} placeholder={t("搜索会话或项目")} />
    <div className="recent-conversation-scroll">
      <ul className="recent-conversation-list" aria-label={t("最近会话")}>
        {items.slice(0, limit).map(conversation => <li key={conversation.id}>
          <ContentButton type="button" className="recent-conversation-row" aria-current={conversation.id === currentId ? "page" : undefined} onClick={() => onOpen(conversation.id)}
            onKeyDown={event => {
              if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
              event.preventDefault();
              const row = event.currentTarget.closest("li");
              const sibling = event.key === "ArrowDown" ? row?.nextElementSibling : row?.previousElementSibling;
              if (sibling) sibling.querySelector("button")?.focus();
              else if (event.key === "ArrowUp") row?.closest(".recent-conversations-dialog")?.querySelector<HTMLInputElement>("input[type=search]")?.focus();
            }}>
            <span className="recent-conversation-identity"><strong title={conversation.title}>{conversation.title}</strong><small title={projectNames.get(conversation.project_id)}>{projectNames.get(conversation.project_id) ?? t("项目不可用")}</small></span>
            <span className="recent-conversation-meta"><ConversationRunMark status={conversation.run_status} unread={unread[conversation.id]} /><time dateTime={conversation.updated_at}>{formatter.format(new Date(conversation.updated_at))}</time></span>
          </ContentButton>
        </li>)}
      </ul>
      {!items.length ? <p className="recent-conversation-empty" role="status">{t(query.trim() ? "没有找到匹配的会话" : "还没有会话，发送一个目标开始吧。")}</p> : null}
      {items.length > limit ? <ContentButton type="button" className="cloud-task-more" onClick={() => setLimit(value => value + 20)}>{t("显示更多会话")}</ContentButton> : null}
    </div>
  </>;
}
