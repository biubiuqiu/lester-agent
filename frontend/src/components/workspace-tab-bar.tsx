"use client";

import { usePopover } from "@astryxdesign/core/Popover";
import { ActionButton, ContentButton } from "@/components/action-button";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { Check, Plus, RotateCcw, X } from "@/components/action-icons";
import { ProductGlyph } from "./product-glyph";
import { ArtifactIcon } from "./workspace-icons";
import { useT } from "./i18n";
import { useFileWorkspace } from "./file-workspace";
import { FileGlyph } from "./file-glyph";
import { MAX_TERMINAL_TABS, MAX_WORKSPACE_TABS, workspaceTabElementId as workspaceTabId, workspacePaneElementId as workspacePaneId, type WorkspaceTab } from "@/lib/workspace-tabs";

export { workspaceTabId, workspacePaneId };

function navigateChoices(event: KeyboardEvent<HTMLDivElement>) {
  if (event.defaultPrevented || event.nativeEvent.isComposing || event.altKey || event.metaKey || event.ctrlKey) return;
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const choices = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled"));
  const index = choices.findIndex(button => button === event.target);
  if (index < 0) return;
  event.preventDefault();
  const next = event.key === "Home" ? 0 : event.key === "End" ? choices.length - 1
    : (index + (event.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length;
  choices[next].focus();
}

export function WorkspaceTabBar({ native, createdAgentId }: { native: boolean; createdAgentId?: string }) {
  const t = useT();
  const { workspaceTabs, activeWorkspaceTab, selectWorkspaceTab, addWorkspaceTab, closeWorkspaceTab, unreadFiles, canReopenClosed, reopenClosed } = useFileWorkspace();
  const list = useRef<HTMLElement>(null);
  const { triggerRef, triggerProps, toggle, render, hide } = usePopover({
    dialogLabel: t("选择标签内容"), isModal: false, hasCloseButton: false, padding: 1,
  });
  const visibleTabs = workspaceTabs.filter(tab => (!native || (tab.kind !== "terminal" && tab.kind !== "skills")) && (tab.kind !== "agent" || createdAgentId));
  const hasVisibleActive = visibleTabs.some(tab => tab.id === activeWorkspaceTab);
  const activeId = hasVisibleActive ? activeWorkspaceTab : visibleTabs[0]?.id ?? null;
  const activeKind = visibleTabs.find(tab => tab.id === activeId)?.kind;
  const label = (tab: WorkspaceTab) => tab.kind === "file" ? tab.path.split("/").at(-1) || tab.path : tab.kind === "terminal" ? tab.serial === 1 ? t("终端") : t("终端 {0}", [tab.serial]) : t({ files: "文件", results: "成果", skills: "技能", agent: "智能体" }[tab.kind]);

  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const reveal = () => {
      element.querySelector('[aria-selected="true"]')?.parentElement?.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(element); reveal();
    return () => observer.disconnect();
  }, [activeWorkspaceTab, visibleTabs.length]);

  const focusTab = (id?: string) => requestAnimationFrame(() => {
    const target = id ? document.getElementById(workspaceTabId(id)) : null;
    (target ?? document.getElementById("workspace-tab-add"))?.focus({ preventScroll: true });
  });
  const close = (tab: WorkspaceTab, index: number) => {
    const focus = document.activeElement;
    const neighbor = visibleTabs[index + 1] ?? visibleTabs[index - 1];
    closeWorkspaceTab(tab.id);
    requestAnimationFrame(() => {
      if (focus instanceof HTMLElement && !focus.isConnected && document.activeElement === document.body) {
        (document.getElementById(workspaceTabId(activeId === tab.id ? neighbor?.id ?? "" : activeId ?? "")) ?? document.getElementById("workspace-tab-add"))?.focus({ preventScroll: true });
      }
    });
  };
  const add = (kind: "files" | "results" | "terminal" | "skills" | "agent") => {
    addWorkspaceTab(kind);
    hide();
  };
  const count = workspaceTabs.filter(tab => tab.kind === "terminal").length;
  const atCapacity = workspaceTabs.length >= MAX_WORKSPACE_TABS;
  return <div className="workspace-tab-bar workspace-tab-strip">
    <nav className="workspace-tabs" ref={list} role="tablist" aria-label={t("工作区标签")}>
      {visibleTabs.map((tab, index) => {
        const active = tab.id === activeId;
        const name = label(tab);
        const displayName = tab.kind === "file" && visibleTabs.some(other =>
          other.kind === "file" && other.id !== tab.id && label(other) === name
        ) ? tab.path : name;
        const unread = tab.kind === "file" && unreadFiles.includes(tab.path);
        return <div className={`workspace-tab ${active ? "active" : ""}`} key={tab.id}>
          <ContentButton type="button" role="tab" id={workspaceTabId(tab.id)} aria-controls={workspacePaneId(tab.id)} aria-selected={active} tabIndex={active || (!hasVisibleActive && index === 0) ? 0 : -1} aria-describedby={unread ? `${workspaceTabId(tab.id)}-unread` : undefined} title={tab.kind === "file" ? tab.path : name} onClick={() => selectWorkspaceTab(tab.id)} onKeyDown={event => {
            if (event.key === "Delete" && event.repeat) { event.preventDefault(); return; }
            let next: WorkspaceTab | undefined;
            if (event.key === "ArrowRight") next = visibleTabs[(index + 1) % visibleTabs.length];
            if (event.key === "ArrowLeft") next = visibleTabs[(index - 1 + visibleTabs.length) % visibleTabs.length];
            if (event.key === "Home") next = visibleTabs[0];
            if (event.key === "End") next = visibleTabs.at(-1);
            if (next) { event.preventDefault(); selectWorkspaceTab(next.id); focusTab(next.id); }
            if (event.key === "Delete") { event.preventDefault(); close(tab, index); }
          }}>
            <span className="workspace-tab-icon" aria-hidden="true">{tab.kind === "file" ? <FileGlyph file={{ name, is_dir: false }} /> : tab.kind === "terminal" ? <ProductGlyph kind="terminal" size={16} /> : tab.kind === "files" ? <ProductGlyph kind="folder" size={16} /> : tab.kind === "results" ? <ArtifactIcon size={15} /> : tab.kind === "skills" ? <ProductGlyph kind="skill" size={15} /> : <ProductGlyph kind="agent" size={15} />}</span>
            <span className="workspace-tab-name">{displayName}</span>{unread ? <i className="file-unread-dot" aria-hidden="true" /> : null}
          </ContentButton>
          <ContentButton type="button" className="workspace-tab-close" tabIndex={active ? 0 : -1} aria-label={t("关闭 {0}", [displayName])} title={tab.kind === "terminal" ? t("关闭终端标签会结束此 Shell。") : t("关闭 {0}", [displayName])} onClick={() => close(tab, index)}><X /></ContentButton>
          {unread ? <span id={`${workspaceTabId(tab.id)}-unread`} className="interaction-sr-only">{t("有未查看的更新")}</span> : null}
        </div>;
      })}
    </nav>
    <ActionButton id="workspace-tab-add" ref={triggerRef} {...triggerProps} type="button" variant="ghost"
      size="sm" isIconOnly label={t("添加工作区标签")} icon={<Plus size={18} />} onClick={toggle} />
    {render(
    <div className="workspace-add-menu" onKeyDown={navigateChoices} role="group" aria-label={t("选择标签内容")}>
        <ContentButton type="button" aria-current={activeKind === "files" ? "true" : undefined} disabled={atCapacity && !workspaceTabs.some(tab => tab.kind === "files")} onClick={() => add("files")}><ProductGlyph kind="folder" size={16} />{t("文件")}{activeKind === "files" ? <Check size={15} aria-hidden="true" /> : null}</ContentButton>
        {!native ? <><ContentButton type="button" disabled={count >= MAX_TERMINAL_TABS || atCapacity} title={count >= MAX_TERMINAL_TABS ? t("最多同时打开 {0} 个终端", [MAX_TERMINAL_TABS]) : undefined} onClick={() => add("terminal")} className="glyph-trigger"><ProductGlyph kind="terminal" size={16} />{t("终端")}</ContentButton>
          <ContentButton type="button" aria-current={activeKind === "skills" ? "true" : undefined} disabled={atCapacity && !workspaceTabs.some(tab => tab.kind === "skills")} onClick={() => add("skills")} className="glyph-trigger"><ProductGlyph kind="skill" size={16} />{t("技能")}{activeKind === "skills" ? <Check size={15} aria-hidden="true" /> : null}</ContentButton>
        </> : null}
        {createdAgentId ? <ContentButton type="button" aria-current={activeKind === "agent" ? "true" : undefined} disabled={atCapacity && !workspaceTabs.some(tab => tab.kind === "agent")} onClick={() => add("agent")}><ProductGlyph kind="agent" size={16} />{t("智能体")}{activeKind === "agent" ? <Check size={15} aria-hidden="true" /> : null}</ContentButton> : null}
        {canReopenClosed ? <ContentButton type="button" className="workspace-reopen" onClick={() => { reopenClosed(); hide(); }}><RotateCcw size={16} aria-hidden="true" />{t("重新打开刚关闭的标签")}</ContentButton> : null}
      </div>, { placement: "below", alignment: "end", style: { width: 210 } })}
  </div>;
}
