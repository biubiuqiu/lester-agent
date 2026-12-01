"use client";

import { NativeSelect } from "@/components/ui/native-select";
import { usePopover } from "@astryxdesign/core/Popover";
import { FormTextInput } from "@/components/form-field";
import { ActionButton, ContentButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";


import { useState, type ReactNode } from "react";
import { ChevronRight, MoreHorizontal, Pin, Plus, Search } from "lucide-react";
import { ProjectRulesEditor } from "./project-rules";
import { ProjectIcon, ConversationIcon } from "./workspace-icons";
import { ProductGlyph } from "./product-glyph";
import { api, type Conversation, type Project } from "@/lib/api";
import { ConversationRunMark, type UnreadRunResult } from "./run-awareness";

export function ProjectRail({
  projects,
  conversations,
  currentId,
  selectedProject,
  unread,
  onOpen,
  onNew,
  onProject,
  projectPage = false,
  search,
  onSearch,
  onProjects,
  onConversation,
}: {
  projects: Project[];
  conversations: Conversation[];
  currentId?: string;
  selectedProject?: string;
  unread: Record<string, UnreadRunResult>;
  onOpen: (id: string) => void;
  onNew: (id: string) => void;
  onProject: (id: string) => void;
  projectPage?: boolean;
  search: string;
  onSearch: (value: string) => void;
  onProjects: (projects: Project[]) => void;
  onConversation: (id: string, patch: Partial<Conversation>) => void;
}) {
  const t = useT();

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [showAll, setShowAll] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [rulesProject, setRulesProject] = useState<Project | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function saveProject(id: string) {
    if (busy || !name.trim()) return;
    setBusy(id || "new");
    setError("");
    try {
      if (id) {
        await api(`/api/v1/projects/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ name }),
        });
        onProjects(
          projects.map((p) => (p.id === id ? { ...p, name: name.trim() } : p)),
        );
      } else {
        const project = await api<Project>("/api/v1/projects", {
          method: "POST",
          body: JSON.stringify({ name }),
        });
        onProjects([...projects, project]);
        onNew(project.id);
      }
      setEditing(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败");
    } finally {
      setBusy("");
    }
  }
  async function pinProject(p: Project) {
    if (busy) return;
    setBusy(p.id);
    setError("");
    try {
      await api(`/api/v1/projects/${p.id}`, {
        method: "PATCH",
        body: JSON.stringify({ pinned: !p.pinned }),
      });
      onProjects(
        projects.map((item) =>
          item.id === p.id ? { ...item, pinned: !item.pinned } : item,
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "置顶失败");
    } finally {
      setBusy("");
    }
  }
  async function organize(c: Conversation, patch: Partial<Conversation>) {
    if (busy) return;
    setBusy(c.id);
    setError("");
    try {
      await api(`/api/v1/conversations/${c.id}/organization`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      onConversation(c.id, patch);
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作失败");
    } finally {
      setBusy("");
    }
  }
  const sorted = [...projects].sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) ||
      Number(b.is_default) - Number(a.is_default) ||
      a.created_at.localeCompare(b.created_at),
  );
  const searching = Boolean(search.trim());
  return (
    <div className="project-rail project-tree-rail">
      {rulesProject ? <ProjectRulesEditor project={rulesProject} onClose={() => setRulesProject(null)} /> : null}
      <FormTextInput className="conversation-search" startIcon={<Search size={15} />} hasClear label={t("搜索会话")} isLabelHidden value={search} onChange={e => onSearch(e.target.value)} placeholder={t("搜索会话")} />
      <div className="tree-section-heading"><span>{searching ? t("搜索结果") : t("项目与会话")}</span><ActionButton label={t("新建项目")} variant="ghost" icon={<Plus size={15} />} isIconOnly className="rail-icon" isDisabled={!!busy} onClick={() => { setEditing(""); setName(""); setError(""); }} /></div>
      {error ? (
        <p className="rail-error" role="alert">
          {t(error)}
        </p>
      ) : null}
      {editing !== null ? (
        <form
          className="project-name-form"
          onSubmit={(e) => {
            e.preventDefault();
            void saveProject(editing);
          }}
        >
          <FormTextInput label={editing ? t("重命名项目") : t("新建项目")} autoFocus
              value={name}
              maxLength={80}
              aria-label={t("项目名称")}
              onChange={(e) => setName(e.target.value)} />
          <div>
            <ActionButton label={t("保存")} variant="ghost" isDisabled={!!busy || !name.trim()} type="submit" />
            <ActionButton label={t("取消")} variant="ghost" type="button" isDisabled={!!busy} onClick={() => setEditing(null)} />
          </div>
        </form>
      ) : null}
      <div className="project-tree-scroll">
        {searching && !conversations.length ? <p className="tree-empty"><T>{"没有找到匹配的会话"}</T></p> : null}
        <ul className="project-tree" aria-label={t("项目与会话")}>
          {sorted.map(project => {
            const items = conversations.filter(c => c.project_id === project.id).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated_at.localeCompare(a.updated_at));
            if (searching && !items.length) return null;
            const opened = searching || !collapsed[project.id];
            const currentIndex = items.findIndex(c => c.id === currentId);
            const limit = searching || showAll[project.id] ? items.length : Math.max(5, currentIndex + 1);
            return <li key={project.id} className={`tree-project ${selectedProject === project.id ? "is-current" : ""}`}>
              <div className="tree-project-row">
                <ActionButton label={t("{0}项目 {1}", [opened ? t("收起") : t("展开"), project.name])} variant="ghost" icon={<ChevronRight className={opened ? "tree-chevron expanded" : "tree-chevron"} size={12} />} isIconOnly className="tree-project-toggle" aria-expanded={opened} onClick={() => setCollapsed(prev => ({ ...prev, [project.id]: opened }))} />
                <ContentButton type="button" className="tree-project-link" aria-label={t("打开项目 {0}", [project.name])} aria-current={projectPage && selectedProject === project.id ? "page" : undefined} onClick={() => onProject(project.id)}>
                  <span className="tree-project-icon"><ProjectIcon size={17} personal={project.is_default} /></span>
                  <span className="tree-project-name" title={project.name}>{project.name}</span>
                  {project.pinned ? <Pin size={11} /> : null}
                  <small>{items.length}</small>
                </ContentButton>
                <ActionButton label={t("在 {0} 中新建会话", [project.name])} variant="ghost" icon={<Plus size={14} />} isIconOnly className="rail-icon tree-new" tooltip={t("新建会话")} onClick={() => { setCollapsed(prev => ({ ...prev, [project.id]: false })); onNew(project.id); }} />
                <RailActions label={t("项目 {0} 的操作", [project.name])}>
                  <ActionButton label={t("项目规则")} variant="ghost" isDisabled={!!busy} onClick={() => setRulesProject(project)} />
                  <ActionButton label={project.pinned ? t("取消项目置顶") : t("置顶项目")} variant="ghost" isDisabled={!!busy} onClick={() => void pinProject(project)} />
                  <ActionButton label={t("重命名项目")} variant="ghost" isDisabled={!!busy} onClick={() => { setEditing(project.id); setName(project.name); }} />
                </RailActions>
              </div>
              {opened ? <ul className="tree-conversations" aria-label={t("{0}中的会话", [project.name])}>
                {items.slice(0, limit).map(c => <li key={c.id} className={`tree-conversation ${c.id === currentId ? "active" : ""} ${c.agent_slug === "agent-designer" ? "is-designer" : ""}`}>
                  <ActionButton className="tree-conversation-link" variant="ghost" label={c.title} tooltip={c.title} aria-current={c.id === currentId ? "page" : undefined} onClick={() => onOpen(c.id)}
                    icon={c.agent_slug === "agent-designer" ? <ProductGlyph kind="designer" size={14} /> : <ConversationIcon size={14} />}
                    endContent={<>{c.pinned ? <Pin size={10} /> : null}<ConversationRunMark status={c.run_status} unread={unread[c.id]} /></>} />
                  <RailActions label={t("会话 {0} 的操作", [c.title])}>
                    <ActionButton label={c.pinned ? t("取消会话置顶") : t("置顶会话")} variant="ghost" isDisabled={!!busy} onClick={() => void organize(c, { pinned: !c.pinned })} />
                    <label><T>{"移动到项目"}</T><NativeSelect aria-label={t("移动会话 {0}", [c.title])} disabled={!!busy} value={c.project_id} onChange={e => void organize(c, { project_id: e.target.value })}>{sorted.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</NativeSelect></label>
                  </RailActions>
                </li>)}
                {!items.length ? <li className="tree-empty"><ActionButton label={t("开始第一个会话")} variant="ghost" onClick={() => onNew(project.id)} /></li> : null}
                {items.length > 5 && !searching ? <li><ActionButton label={showAll[project.id] ? t("收起历史会话") : t("查看全部 {0} 个会话", [items.length])} variant="ghost" className="tree-show-more" onClick={() => setShowAll(prev => ({ ...prev, [project.id]: !prev[project.id] }))} /></li> : null}
              </ul> : null}
            </li>;
          })}
        </ul>
      </div>
    </div>
  );
}

function RailActions({ label, children }: { label: string; children: ReactNode }) {
  const { triggerRef, triggerProps, toggle, render, hide } = usePopover({ dialogLabel: label, isModal: false, hasCloseButton: false, padding: 0 });
  return <div className="rail-menu">
    <ActionButton ref={triggerRef} {...triggerProps} label={label} className="rail-actions-trigger" variant="ghost" isIconOnly icon={<MoreHorizontal size={15} />} onClick={toggle} />
    {render(<div className="rail-actions-popover" onClick={event => {
      if ((event.target as Element).closest("button")) hide();
    }}>{children}</div>, { placement: "below", alignment: "end", style: { width: "min(220px, calc(100vw - 16px))" } })}
  </div>;
}
