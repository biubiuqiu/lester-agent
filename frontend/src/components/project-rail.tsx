"use client";

import { useProjectTree } from "./workspace-navigation";
import { ProjectIcon } from "./workspace-icons";
import { NativeSelect } from "@/components/ui/native-select";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { SideNavItem } from "@astryxdesign/core/SideNav";
import { usePopover } from "@astryxdesign/core/Popover";
import { FormTextInput } from "@/components/form-field";
import { ActionButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";


import { useRef, useState, type ReactNode } from "react";
import { BookOpen, ChevronDown, ChevronUp, FolderOpen, MoreHorizontal, Pencil, Pin, PinOff, Plus, Search, SquarePen } from "@/components/action-icons";
import { ProjectRulesEditor } from "./project-rules";
import { api, type Conversation, type Project } from "@/lib/api";
import { ConversationRunMark, type UnreadRunResult } from "./run-awareness";

export function ProjectRail({
  owner,
  recent,
  compact,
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
  owner: string;
  recent: ReactNode;
  compact: boolean;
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

  const { viewport, collapsed, setCollapsed, showAll, setShowAll } = useProjectTree(owner, Boolean(search.trim()));
  const [searchCollapsed, setSearchCollapsed] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [rulesProject, setRulesProject] = useState<Project | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const createButton = useRef<HTMLButtonElement>(null);
  const projectName = useRef<HTMLInputElement>(null);
  const projectTree = useRef<HTMLElement>(null);
  function finishEditing() {
    setEditing(null);
    setError("");
    requestAnimationFrame(() => {
      // A delayed save must not pull focus away from a different control.
      if (document.activeElement !== document.body) return;
      const trigger = editing && projectTree.current?.querySelector<HTMLButtonElement>(
        `[data-project-actions="${CSS.escape(editing)}"] button`,
      );
      (trigger || createButton.current)?.focus();
    });
  }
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
      if (id) finishEditing();
      else setEditing(null);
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
  const matchesProject = (project: Project) => project.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
  // A one-row remainder costs as much space as the disclosure itself.
  const limit = compact ? 2 : 4;
  const previewProjects = sorted.filter((project, index) =>
    index < limit || project.pinned || (projectPage && project.id === selectedProject),
  );
  const hasMoreProjects = sorted.length > previewProjects.length + 1;
  const visibleProjects = searching || showAll.projects || !hasMoreProjects ? sorted : previewProjects;

  const activity = [...conversations].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const pinnedFirst = (a: Conversation, b: Conversation) => Number(b.pinned) - Number(a.pinned);
  const byProject = new Map<string, Conversation[]>();
  for (const chat of activity) {
    const group = byProject.get(chat.project_id);
    if (group) group.push(chat);
    else byProject.set(chat.project_id, [chat]);
  }

  // Exclude only rows actually shown in a folder. Its older chats stay reachable.
  const inFolders = new Set<string>();
  const groups = visibleProjects.map(project => {
    const opened = searching ? !searchCollapsed[project.id] : collapsed[project.id] === false;
    const items = byProject.get(project.id) ?? [];
    const preview = opened ? items.sort(pinnedFirst).filter((c, index) => index < 5 || c.id === currentId) : [];
    const visible = opened && (searching || showAll[project.id]) ? items : preview;
    for (const chat of visible) inFolders.add(chat.id);
    const hasMore = items.length > preview.length;
    return { project, opened, items, visible, hasMore };
  });
  const remaining = searching ? [] : activity.filter(c => !inFolders.has(c.id));
  const recentPreview = remaining.filter((c, index) => index < 20 || c.pinned || c.id === currentId);
  const recentRows = (showAll.recent ? remaining : recentPreview).sort(pinnedFirst);

  const conversationRow = (c: Conversation) => <SideNavItem key={c.id} label={c.title} className="rail-conversation-link"
    {...{ title: c.title, "aria-label": c.title }} isSelected={c.id === currentId} onClick={() => onOpen(c.id)}
    endContent={<>{c.pinned ? <Pin size={11} aria-hidden /> : null}<ConversationRunMark status={c.run_status} unread={unread[c.id]} /></>}
    actions={<span className="rail-row-actions"><RailActions label={t("会话 {0} 的操作", [c.title])}>
      <ActionButton label={c.pinned ? t("取消会话置顶") : t("置顶会话")} icon={c.pinned ? <PinOff size={16} /> : <Pin size={16} />} variant="ghost" isDisabled={!!busy} onClick={() => void organize(c, { pinned: !c.pinned })} />
      <label><T>{"移动到项目"}</T><NativeSelect aria-label={t("移动会话 {0}", [c.title])} disabled={!!busy} value={c.project_id} onChange={e => void organize(c, { project_id: e.target.value })}>{sorted.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</NativeSelect></label>
    </RailActions></span>} />;
  const historyToggle = (scope: string) => <ActionButton
    className="rail-history-toggle" variant="ghost" size="sm" type="button"
    label={scope === "projects"
      ? (showAll[scope] ? t("收起项目") : t("显示更多项目"))
      : (showAll[scope] ? t("收起历史会话") : t("显示更多会话"))}
    endContent={showAll[scope] ? <ChevronUp size={12} aria-hidden /> : <ChevronDown size={12} aria-hidden />}
    aria-expanded={!!showAll[scope]}
    onClick={() => setShowAll(prev => ({ ...prev, [scope]: !prev[scope] }))}
  />;
  return (
    <div className="project-rail project-tree-rail">
      {rulesProject ? <ProjectRulesEditor project={rulesProject} onClose={() => setRulesProject(null)} /> : null}
      <FormTextInput className="conversation-search" startIcon={<Search size={17} />} hasClear label={t("搜索会话或项目")} isLabelHidden value={search}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
          if (event.key === "Escape" && search) {
            event.preventDefault(); setSearchCollapsed({}); onSearch("");
          }
          if (event.key === "Enter" && searching && conversations.length === 1 && !event.repeat) {
            event.preventDefault(); onOpen(conversations[0].id);
          }
        }} onChange={e => { setSearchCollapsed({}); onSearch(e.target.value); }} placeholder={t("搜索会话或项目")} />
      {error && <p className="rail-error" role="alert">{t(error)}</p>}
      <div className="project-tree-scroll" ref={viewport}>
        <div className="tree-section-heading"><span>{searching ? t("搜索结果") : t("项目")}</span><ActionButton ref={createButton} label={t("新建项目")} tooltip={t("新建项目")} variant="ghost" icon={<Plus size={15} />} isIconOnly className="rail-icon"
          isDisabled={!!busy || Boolean(editing)} aria-expanded={editing === ""} onClick={() => {
            if (editing === "") { projectName.current?.focus(); return; }
            setEditing(""); setName(""); setError("");
          }} /></div>
        {editing !== null ? (
          <form
            className="project-name-form"
            onKeyDown={event => {
              if (event.key === "Escape" && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {
                event.preventDefault();
                if (!busy) finishEditing();
              }
            }}
            onSubmit={(e) => {
              e.preventDefault();
              void saveProject(editing);
            }}
          >
            <FormTextInput ref={projectName} label={editing ? t("重命名项目") : t("新建项目")} autoFocus readOnly={!!busy}
                value={name}
                maxLength={80}
                aria-label={t("项目名称")}
                onChange={(e) => setName(e.target.value)} />
            <div className="project-name-actions">
              <ActionButton label={t("取消")} variant="ghost" type="button" isDisabled={!!busy} onClick={finishEditing} />
              <ActionButton label={t("保存")} isLoading={busy === (editing || "new")} loadingLabel={t("保存中…")} variant="primary" isDisabled={!!busy || !name.trim()} type="submit" />
            </div>
          </form>
        ) : null}
        {searching && !conversations.length && !projects.some(matchesProject) ? <p className="tree-empty"><T>{"没有找到匹配的会话"}</T></p> : null}
        <nav ref={projectTree} className="rail-project-tree" aria-label={t("项目与会话")}>
          {groups.map(({ project, opened, items, visible, hasMore }) => {
            if (searching && !items.length && !matchesProject(project)) return null;
            return <SideNavItem key={project.id} label={project.name}
              icon={<ProjectIcon personal={project.is_default} open={opened} size={18} className="rail-folder" />}
              className="rail-project-link" {...{ title: project.name, "aria-label": project.name }}
              isSelected={projectPage && selectedProject === project.id}
              collapsible={{ isCollapsed: !opened, onCollapsedChange: value => (searching ? setSearchCollapsed : setCollapsed)(prev => ({ ...prev, [project.id]: value })) }}
              endContent={project.pinned ? <Pin size={12} aria-hidden /> : undefined}
              actions={<span className="rail-row-actions" data-project-actions={project.id}>
                <DropdownMenu
                  button={{ label: t("项目 {0} 的操作", [project.name]), variant: "ghost", size: "sm", isIconOnly: true, icon: <MoreHorizontal size={15} /> }}
                  hasChevron={false}
                  items={[
                    { label: t("新建会话"), icon: <SquarePen size={16} />, onClick: () => { setCollapsed(prev => ({ ...prev, [project.id]: false })); onNew(project.id); } },
                    { label: t("打开项目 {0}", [project.name]), icon: <FolderOpen size={16} />, onClick: () => onProject(project.id) },
                    { type: "divider" },
                    { label: t("项目规则"), icon: <BookOpen size={16} />, isDisabled: !!busy, onClick: () => setRulesProject(project) },
                    { label: project.pinned ? t("取消项目置顶") : t("置顶项目"), icon: project.pinned ? <PinOff size={16} /> : <Pin size={16} />, isDisabled: !!busy, onClick: () => void pinProject(project) },
                    { label: t("重命名项目"), icon: <Pencil size={16} />, isDisabled: !!busy || editing !== null, onClick: () => {
                      setError(""); setEditing(project.id); setName(project.name);
                      requestAnimationFrame(() => projectName.current?.select());
                    } },
                  ]}
                />
              </span>}>
              {opened && visible.map(conversationRow)}
              {opened && !items.length && <SideNavItem label={t("开始第一个会话")} icon={<Plus size={14} />} className="rail-start-conversation" onClick={() => onNew(project.id)} />}
              {opened && !searching && hasMore && historyToggle(project.id)}
            </SideNavItem>;
          })}
          {searching && activity.filter(c => !projects.some(p => p.id === c.project_id)).map(conversationRow)}
          {!searching && hasMoreProjects && historyToggle("projects")}
          <div className="rail-recent-list" hidden={searching}>
            {recent}
            {recentRows.map(conversationRow)}
            {remaining.length > recentPreview.length && historyToggle("recent")}
          </div>
        </nav>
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
