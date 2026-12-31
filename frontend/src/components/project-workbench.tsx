"use client";

import { Tab, TabList } from "@astryxdesign/core/TabList";
import { FormTextInput } from "@/components/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { LoadingStatus } from "@/components/activity-mark";
import { ActionButton, ContentButton } from "@/components/action-button";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Plus, RefreshCw, Search, SlidersHorizontal } from "@/components/action-icons";
import type { Conversation, Project, UserProfile } from "@/lib/api";
import { updateView, viewKey } from "@/lib/conversation-view-state";
import { listDirectory, relativeFilePath } from "@/lib/file-inventory";
import { projectResults, type ProjectDeliverable, type ProjectResultPage } from "@/lib/project-workbench";
import { readProjectView, saveProjectView } from "@/lib/project-view-state";
import { useI18n, useT } from "./i18n";
import { ProjectRulesEditor } from "./project-rules";
import { ArtifactIcon, ConversationIcon, ProjectIcon } from "./workspace-icons";
import { ProductGlyph } from "./product-glyph";
import { fileKind } from "@/lib/file-kind";
import { ConversationRunMark, type UnreadRunResult } from "./run-awareness";

export function ProjectWorkbench({ project, conversations, user, unread, onOpen }: {
  project: Project; conversations: Conversation[]; user: UserProfile;
  unread: Record<string, UnreadRunResult>; onOpen: (id: string) => void;
}) {
  const t = useT(), { locale } = useI18n(), router = useRouter(), id = useId();
  const storageKey = viewKey(user.user_id, user.workspace_id, project.id);
  const [initial] = useState(() => readProjectView(storageKey));
  const [tab, setTab] = useState(initial.tab);
  const [search, setSearch] = useState(initial.search), [query, setQuery] = useState(initial.search.trim()), [kind, setKind] = useState(initial.kind);
  const [feed, setFeed] = useState<{ key: string; data: ProjectResultPage } | null>(initial.feed);
  const [loading, setLoading] = useState(!initial.paged || !initial.feed), [error, setError] = useState(""), [attempt, setAttempt] = useState(0);
  const [more, setMore] = useState(false), [refreshing, setRefreshing] = useState(false);
  const [opening, setOpening] = useState<{ id: string; modify: boolean } | null>(null);
  const [actionError, setActionError] = useState(""), [rules, setRules] = useState(false), [conversationLimit, setConversationLimit] = useState(initial.conversationLimit);
  const generation = useRef(0), paged = useRef(initial.paged), morePending = useRef(false), action = useRef<AbortController | null>(null);
  const surface = useRef<HTMLDivElement>(null), restore = useRef(true), initialFeed = useRef(initial.feed);
  const snapshot = useRef(initial);
  const queryKey = JSON.stringify([project.id, query, kind]);
  useEffect(() => { const timer = setTimeout(() => setQuery(search.trim()), 250); return () => clearTimeout(timer); }, [search]);
  useEffect(() => () => action.current?.abort(), []);
  useEffect(() => {
    snapshot.current = { tab, search, kind, conversationLimit, feed, paged: paged.current, scroll: snapshot.current.scroll };
    saveProjectView(storageKey, snapshot.current);
  }, [storageKey, tab, search, kind, conversationLimit, feed]);
  useEffect(() => () => saveProjectView(storageKey, snapshot.current, true), [storageKey]);
  useEffect(() => {
    if (restore.current && (tab === "conversations" || feed?.key === queryKey)) {
      if (surface.current) surface.current.scrollTop = initial.scroll;
      restore.current = false;
    }
  }, [tab, feed, queryKey, initial.scroll]);
  useEffect(() => {
    if (tab !== "results") return;
    const epoch = ++generation.current, controller = new AbortController();
    const keepPages = initialFeed.current?.key === queryKey && paged.current;
    initialFeed.current = null;
    let pending = false; paged.current = Boolean(keepPages); morePending.current = false;
    const load = async () => {
      if (pending || document.hidden) return;
      pending = true; setLoading(true); setError(""); setMore(false);
      try {
        const data = await projectResults(project.id, query, kind, "", controller.signal);
        if (!controller.signal.aborted && generation.current === epoch) setFeed({ key: queryKey, data });
      } catch { if (!controller.signal.aborted && generation.current === epoch) setError(t("项目成果加载失败，请重试")); }
      finally { pending = false; if (!controller.signal.aborted && generation.current === epoch) { setLoading(false); setRefreshing(false); } }
    };
    const visible = () => { if (!paged.current && !morePending.current) void load(); };
    if (!keepPages) void load();
    const timer = setInterval(visible, 15000); document.addEventListener("visibilitychange", visible);
    return () => { controller.abort(); generation.current = epoch + 1; clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [project.id, query, kind, queryKey, attempt, tab, t]);

  const current = feed?.key === queryKey ? feed.data : null;
  const refresh = () => {
    if (loading || more || refreshing) return;
    setRefreshing(true);
    setAttempt(value => value + 1);
  };
  const loadMore = async () => {
    if (morePending.current || loading || !current?.next_cursor) return;
    morePending.current = true; setMore(true); setError(""); const epoch = generation.current;
    try {
      const data = await projectResults(project.id, query, kind, current.next_cursor, AbortSignal.timeout(20000));
      if (generation.current === epoch) {
        paged.current = true;
        setFeed(previous => previous?.key === queryKey ? { key: queryKey, data: { ...data, deliverables: [...previous.data.deliverables, ...data.deliverables.filter(item => !previous.data.deliverables.some(old => old.id === item.id))] } } : previous);
      }
    } catch { if (generation.current === epoch) setError(t("项目成果加载失败，请重试")); }
    finally { if (generation.current === epoch) { morePending.current = false; setMore(false); } }
  };

  const openResult = async (item: ProjectDeliverable, modify: boolean) => {
    if (action.current) return;
    const controller = new AbortController(); action.current = controller;
    setOpening({ id: item.id, modify }); setActionError("");
    try {
      const path = relativeFilePath(item.conversation_id, item.entry_path);
      if (!path || path !== item.entry_path) throw new Error("missing");
      const directory = path.split("/").slice(0, -1).join("/");
      const files = await listDirectory(item.conversation_id, directory, AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]));
      if (controller.signal.aborted) return;
      if (!files.some(file => file.path === path && !file.is_dir)) throw new Error("missing");
      if (modify) {
        updateView(viewKey(user.user_id, user.workspace_id, item.conversation_id), { reference: path, selected: null, workspacePanelOpen: false, workspacePanelIntent: true });
        onOpen(item.conversation_id);
      } else router.push(`/app/c/${item.conversation_id}?preview=${encodeURIComponent(path)}`);
    } catch { if (!controller.signal.aborted) setActionError(t("无法打开成果，请到来源会话检查文件或重试。")); }
    finally { if (!controller.signal.aborted) { action.current = null; setOpening(null); } }
  };
  const cancelOpening = () => {
    action.current?.abort(); action.current = null;
    setOpening(null); setActionError("");
  };
  const changeTab = (value: "results" | "conversations") => {
    if (value === tab) return;
    cancelOpening(); setRefreshing(false);
    setTab(value); setSearch(""); setQuery(""); setConversationLimit(24);
  };
  const projectConversations = conversations.filter(item => item.project_id === project.id && item.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())).toSorted((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated_at.localeCompare(a.updated_at));
  const stamp = (value: string) => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
  const states: Record<string, string> = { idle: "已就绪", running: "正在工作", cancelling: "正在停止", completed: "已完成", failed: "需要检查", cancelled: "已停止" };

  return <div className="project-workbench" ref={surface} onScroll={event => { snapshot.current = { ...snapshot.current, scroll: event.currentTarget.scrollTop }; saveProjectView(storageKey, snapshot.current); }}>
    <div className="project-workbench-content">
      <header className="project-workbench-heading">
        <div className="project-title"><ProjectIcon size={28} personal={project.is_default} /><h1>{project.name}</h1></div>
        <div className="project-heading-actions"><ActionButton label={t("项目规则")} variant="ghost" icon={<SlidersHorizontal size={17} />} isIconOnly type="button" className="project-rules-button" onClick={() => setRules(true)} tooltip={t("项目规则")} /><Link className="project-primary" href={`/app/p/${project.id}`}><Plus size={16} />{t("新任务")}</Link></div>
      </header>
      <div className="project-workbench-navigation"><TabList value={tab} onChange={value => changeTab(value === "conversations" ? "conversations" : "results")} role="tablist" aria-label={t("项目内容")}>
        <Tab onFocus={() => changeTab("results")} id={`${id}-results`} panelId={`${id}-panel`} value="results" label={t("成果")} />
        <Tab onFocus={() => changeTab("conversations")} id={`${id}-conversations`} panelId={`${id}-panel`} value="conversations" label={t("会话")}
          endContent={<small>{conversations.filter(item => item.project_id === project.id).length}</small>} />
      </TabList><Link href={`/app/artifacts?project=${encodeURIComponent(project.id)}&returnTo=${encodeURIComponent(`/app/p/${project.id}/overview`)}`}>{t("已发布站点")}<ArrowUpRight size={13} /></Link></div>
      <div className="project-search-row"><FormTextInput startIcon={<Search size={15} />} label={t(tab === "results" ? "搜索项目成果" : "搜索项目会话")} isLabelHidden maxLength={120} value={search} onChange={event => { cancelOpening(); setSearch(event.target.value); }} placeholder={t(tab === "results" ? "搜索成果或来源会话" : "搜索项目会话")} />{tab === "results" ? <><NativeSelect aria-label={t("成果类型")} value={kind} onChange={event => { cancelOpening(); setKind(event.target.value); }}><option value="">{t("所有类型")}</option><option value="html">{t("网页")}</option><option value="markdown">{t("文档")}</option></NativeSelect><ActionButton label={t("刷新成果")} variant="ghost" icon={<RefreshCw size={16} />} isIconOnly type="button" className="project-refresh" isDisabled={loading || more} isLoading={refreshing && Boolean(current)} loadingLabel={t("正在加载…")} onClick={refresh} /></> : null}</div>
      <section id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${tab}`} aria-busy={tab === "results" && (loading || more)}>
        {tab === "results" ? <>
          <p className="project-catalogue-note">{t("汇总项目会话中已登记的网页和文档；预览时检查当前文件。")}</p>
          {error ? <p className="project-workbench-error" role="alert">{error}<ActionButton label={t("重试")} variant="ghost" type="button" isDisabled={loading || more} onClick={refresh} /></p> : null}
          {actionError ? <p className="project-workbench-error" role="alert">{actionError}</p> : null}
          {!current && !error ? <p className="project-workbench-status"><LoadingStatus label={t("正在加载…")} /></p> : null}
          {current?.deliverables.length === 0 && !error ? <div className="project-workbench-empty"><ArtifactIcon size={27} /><h2>{t(search.trim() || kind ? "没有匹配的成果" : "项目的成果，从这里积累")}</h2><p>{t(search.trim() || kind ? "试试其他关键词或成果类型。" : "在项目会话中生成并登记网页或文档后，会出现在这里。其他文件可在来源会话中查看。")}</p><Link href={`/app/p/${project.id}`}>{t("开始新任务")}<ArrowUpRight size={14} /></Link></div> : null}
          <div className="project-result-grid">{current?.deliverables.map(item => <article className="project-result-card" key={item.id}>
            <div className="project-result-copy">
              <header>
                <ProductGlyph kind={item.kind === "html" ? "web" : fileKind(item.entry_path)} size={32} />
                <div><h2>{item.title}</h2><p className="project-result-path" title={item.entry_path}>{item.entry_path}</p></div>
              </header>
              {item.summary ? <p className="project-result-summary">{item.summary}</p> : null}
            </div>
            <div className="project-result-meta"><span>{t(item.kind === "html" ? "网页" : "文档")}</span><span>{t("待验收")}</span>{item.run_status === "running" || item.run_status === "cancelling" ? <span>{t("来源任务仍在运行")}</span> : item.run_status === "failed" || item.run_status === "cancelled" ? <span>{t("来源任务未正常完成")}</span> : null}</div>
            <div className="project-result-source"><Link href={`/app/c/${item.conversation_id}`} aria-label={t("来源会话：{0}", [item.conversation_title])} title={item.conversation_title}><ConversationIcon size={12} />{item.conversation_title}</Link><time dateTime={item.updated_at} title={t("成果登记更新于 {0}", [stamp(item.updated_at)])}>{stamp(item.updated_at)}</time></div>
            <footer><ActionButton label={t("预览")} isLoading={opening?.id === item.id && !opening.modify} loadingLabel={t("正在打开…")} variant="ghost" type="button" className="project-result-preview" isDisabled={Boolean(opening)} onClick={() => void openResult(item, false)} aria-label={t("预览项目成果 {0}", [item.title])} /><ActionButton label={t("继续修改")} isLoading={opening?.id === item.id && opening.modify} loadingLabel={t("正在打开…")} variant="ghost" icon={<ArrowUpRight size={13} />} type="button" isDisabled={Boolean(opening)} onClick={() => void openResult(item, true)} aria-label={t("继续修改项目成果 {0}", [item.title])} /></footer>
          </article>)}</div>
          {current?.next_cursor ? <ActionButton label={t("加载更多成果")} isLoading={more} loadingLabel={t("正在加载…")} variant="ghost" type="button" className="project-load-more" isDisabled={loading || more} onClick={() => void loadMore()} /> : null}
        </> : <>
          {projectConversations.length ? <div className="project-conversation-list">{projectConversations.slice(0, conversationLimit).map(item => <ContentButton type="button" key={item.id} onClick={() => onOpen(item.id)}><span className="project-conversation-icon"><ConversationIcon size={16} /></span><span><strong>{item.title}</strong><small>{t(states[item.run_status] || "状态尚未确认")} · {stamp(item.updated_at)}</small></span><ConversationRunMark status={item.run_status} unread={unread[item.id]} /><ArrowUpRight size={15} /></ContentButton>)}</div> : <div className="project-workbench-empty"><ConversationIcon size={27} /><h2>{t(search.trim() ? "没有找到匹配的会话" : "还没有项目会话")}</h2><Link href={`/app/p/${project.id}`}>{t("开始新任务")}<ArrowUpRight size={14} /></Link></div>}
          {projectConversations.length > conversationLimit ? <ActionButton label={t("加载更多会话")} variant="ghost" type="button" className="project-load-more" onClick={() => setConversationLimit(value => value + 24)} /> : null}
        </>}
      </section>
    </div>
    {rules ? <ProjectRulesEditor project={project} onClose={() => setRules(false)} /> : null}
  </div>;
}
