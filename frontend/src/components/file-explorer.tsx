"use client";
import { FileGlyph } from "./file-glyph";
import { ProductGlyph } from "./product-glyph";
import { fileExtension, imageExtensions, textExtensions } from "@/lib/file-kind";
import { useTreeFocus } from "@astryxdesign/core/hooks";
import { Badge } from "@astryxdesign/core/Badge";
import { usePopover } from "@astryxdesign/core/Popover";
import { ActivityMark, LoadingStatus } from "@/components/activity-mark";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { ActionButton, ContentButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";


/* eslint-disable @next/next/no-img-element -- Workspace images use authenticated runtime URLs and unknown dimensions. */

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ChevronRight,
  Code2,
  Eye,
  ExternalLink,
  RefreshCw,
  MessageSquare,
} from "@/components/action-icons";
import {
  conversationFilePreviewURL,
  FileEntry,
  readConversationFile,
} from "@/lib/api";

import { useFileWorkspace, FileDownload } from "./file-workspace";
import { readView, updateView } from "@/lib/conversation-view-state";
import { usePreviewScroll } from "./use-preview-scroll";
import { PublishFileButton } from "./artifact-manager";
import { FileChanges } from "./file-changes";
import { FileError } from "./file-error";
import { MessageContent } from "./message-content";
import { buildHTMLPreview } from "@/lib/html-preview";

type DirectoryState = {
  entries: FileEntry[];
  loading?: boolean;
  error: string;
};

type PreviewState = {
  key: string;
  identity?: string;
  updatedAt?: number;
  content: string;
  error: string;
};

type PreviewKind = "html" | "markdown" | "text" | "image" | "pdf" | "unsupported";

const maxTextPreviewBytes = 768 * 1024;
const SourcePreview = dynamic(
  () => import("@/components/source-preview").then((module) => module.SourcePreview),
  {
    ssr: false,
    loading: () => <div className="file-preview-state" role="status"><ActivityMark /><T>{"正在加载代码预览…"}</T></div>,
  },
);

export function FileExplorer({ conversationId, view = "preview", filePath, active = true }: { conversationId: string; view?: "browser" | "preview"; filePath?: string; active?: boolean }) {
  const t = useT();
  const { storageKey, directories, signature, running, selected: lastSelected, changes, files, loading, refreshing, error, limited, open, panelOpen, refresh, loadDirectory, setExpanded, setReference, setPanelOpen, modes, fileRevisions, setPreviewMode: setWorkspacePreviewMode } = useFileWorkspace();
  const selected = view === "browser" ? null : filePath ? files.find(file => file.path === filePath) ?? Object.values(directories).flatMap(directory => directory.entries).find(file => !file.is_dir && file.path === filePath) ?? null : lastSelected;
  const [expanded, setTreeExpanded] = useState<Set<string>>(() => new Set(readView(storageKey).directories));
  const { triggerRef, triggerProps, toggle, isOpen: changesOpen, hide: hideChanges, render: renderChanges } = usePopover({
    dialogLabel: t("文件变化"), isModal: false, hasCloseButton: false, padding: 3,
  });
  useEffect(() => {
    if (!active && changesOpen) hideChanges();
  }, [active, changesOpen, hideChanges]);
  const previewMode = selected ? modes[selected.path] ?? "preview" : "preview";
  const setPreviewMode = (mode: "preview" | "source") => {
    if (!selected) return;
    setWorkspacePreviewMode(selected.path, mode);
  };
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [preview, setPreview] = useState<PreviewState>({ key: "", content: "", error: "" });

  const selectedKind = selected ? previewKind(selected.path) : "unsupported";
  const selectedPath = selected?.path;
  const needsTextContent = selectedKind === "text" || selectedKind === "html" || selectedKind === "markdown";
  // HTML can embed local assets: rebuild when their directory metadata changes too.
  const assetRevision = selectedKind === "html" && previewMode === "preview" ? `${signature}:${JSON.stringify(fileRevisions)}` : "";
  const previewKey = selected ? `${selected.path}:${selected.modified_at}:${selected.size}:${fileRevisions[selected.path] ?? 0}:${previewMode}:${assetRevision}` : "";
  const previewTooLarge = Boolean(selected && needsTextContent && selected.size > maxTextPreviewBytes);
  const identity = JSON.stringify([selectedPath, previewMode]);
  const activePreview: PreviewState & { loading: boolean } = previewTooLarge
    ? { key: previewKey, content: "", error: t("文件超过 {0}，请在 Terminal 中查看。", [formatBytes(maxTextPreviewBytes)]), loading: false }
    : preview.key === previewKey
      ? { ...preview, loading: false }
      : { key: previewKey, content: preview.identity === identity ? preview.content : "", error: "", loading: needsTextContent };

  useEffect(() => {
    if (!selectedPath || !needsTextContent || previewTooLarge) return;
    const controller = new AbortController();
    readConversationFile(conversationId, selectedPath, controller.signal)
      .then(async (content) => selectedKind === "html" && previewMode === "preview"
        ? buildHTMLPreview(conversationId, selectedPath, content, controller.signal)
        : content)
      .then((content) => { if (!controller.signal.aborted) setPreview((previous) => ({ key: previewKey, identity, content, error: "", updatedAt: previous.identity === identity && previous.key !== previewKey ? Date.now() : undefined })); })
      .catch((reason: Error) => {
        if (!controller.signal.aborted && reason.name !== "AbortError") setPreview({ key: previewKey, content: "", error: reason.message });
      });
    return () => controller.abort();
  }, [conversationId, identity, needsTextContent, previewAttempt, previewKey, previewMode, previewTooLarge, selectedPath, selectedKind]);

  const openingDirectories = useRef(new Set<string>());
  const toggleDirectory = useCallback((path: string) => {
    const next = new Set(expanded);
    const opening = !next.delete(path);
    if (opening) next.add(path);
    setTreeExpanded(next);
    updateView(storageKey, { directories: [...next].slice(-64) });
    // Reopening a failed folder is an explicit retry. Collapsing a pending
    // one must not launch a second request that can replace a newer listing.
    if (opening && (!directories[path] || directories[path].error) && !openingDirectories.current.has(path)) {
      openingDirectories.current.add(path);
      void loadDirectory(path).finally(() => openingDirectories.current.delete(path));
    }
  }, [directories, expanded, loadDirectory, storageKey]);

  const { treeRef, handleKeyDown, handleFocus } = useTreeFocus<HTMLDivElement>({
    hasRovingTabIndex: true,
    onToggleExpand: toggleDirectory,
    onActivate: item => { item.click(); return true; },
  });

  const selectFile = useCallback((file: FileEntry) => {
    open(file);
  }, [open]);

  return <div className={`file-explorer ${view === "browser" ? "workspace-file-browser" : "workspace-file-preview preview-focused"}`}>
    {view === "browser" ? <section className="file-tree-pane" aria-label={t("会话文件资源管理器")}>
      <header className="file-explorer-toolbar">
        <strong className="file-browser-heading"><T>{"目录"}</T></strong>
        {changes.length || limited ? <>
          <ActionButton {...triggerProps} ref={triggerRef} label={t("查看文件变化")} className="file-browser-changes-trigger" variant="ghost" size="sm" type="button" onClick={toggle}>
            {t("变化")}{changes.length ? <span className="file-change-count">{changes.length}</span> : null}
          </ActionButton>
          {renderChanges(<div className="file-changes-popover">
            <strong>{t("文件变化")}</strong>
            <p>{t("包含本轮文件操作及本次打开期间检测到的变化；不是完整历史或回滚快照。")}{limited ? t("目录较大或部分读取失败，仅展示已同步范围。") : ""}</p>
            {changes.map(change => {
              const file = change.kind !== "deleted" ? files.find(file => file.path === change.path) : undefined;
              return <ContentButton key={change.path} type="button" disabled={!file} title={change.path} onClick={() => {
                if (!file) return;
                hideChanges();
                selectFile(file);
              }}><Badge variant={change.kind === "deleted" ? "warning" : change.kind === "added" ? "success" : "neutral"} label={t(change.kind === "added" ? "新增" : change.kind === "deleted" ? "删除" : "更新")} /><span>{change.path}</span></ContentButton>;
            })}
          </div>, { placement: "below", alignment: "start", offset: 4, style: { width: "min(340px, calc(100vw - 24px))" } })}
        </> : null}
        <span className="file-sync-label" title={t("工具执行后同步；运行时每 5 秒、空闲时每 15 秒检查")}><T>{"自动同步"}</T></span>
        <ContentButton type="button" onClick={refresh} disabled={loading || refreshing} isLoading={refreshing} loadingLabel={t("正在同步文件…")} title={t("刷新文件")} aria-label={t("刷新文件")}><RefreshCw /></ContentButton>
      </header>
      <div className="file-tree-scroll">
        <FileChanges key={conversationId} conversationId={conversationId} running={running} visible={active && panelOpen} onRestored={refresh} />
        <div role="tree" aria-label={t("文件")} ref={treeRef} onKeyDown={handleKeyDown} onFocus={handleFocus}>
          {loading ? <LoadingStatus className="file-tree-status" label={t("正在同步文件…")} /> : error && !directories[""] ? null : <FileTreeItems directoryPath="" depth={0} directories={directories} expanded={expanded} selectedPath={lastSelected?.path || ""} onToggle={toggleDirectory} onSelect={selectFile} />}
        </div>
      </div>
    </section> : null}
    {error && !refreshing ? <FileError detail={t(error)} onRetry={refresh} /> : null}
    {view === "preview" ? <div className="file-tab-panel">
      {filePath && !selected ? (loading || refreshing
        ? <div className="file-preview-state"><LoadingStatus label={t("正在读取文件…")} /></div>
        : error ? null : <FileError detail={t("文件不存在或已删除")} onRetry={refresh} />)
        : <FilePreview active={active && panelOpen} key={`${selected?.path ?? "empty"}:${previewMode}`} onRetry={() => { setPreview((value) => ({ ...value, key: "", error: "" })); setPreviewAttempt((value) => value + 1); }} storageKey={storageKey} conversationId={conversationId} file={selected} kind={selectedKind} mode={previewMode} preview={activePreview} onModeChange={setPreviewMode} onReference={() => { if (selected) setReference(selected.path); setExpanded(false); setPanelOpen(false); }} />}</div> : null}
  </div>;
}

function FileTreeItems({
  directoryPath,
  depth,
  directories,
  expanded,
  selectedPath,
  onToggle,
  onSelect,
}: {
  directoryPath: string;
  depth: number;
  directories: Record<string, DirectoryState>;
  expanded: Set<string>;
  selectedPath: string;
  onToggle: (path: string) => void;
  onSelect: (file: FileEntry) => void;
}) {
  const t = useT();
  const state = directories[directoryPath];
  if (!state || state.loading) return <div className="file-tree-status" role="status" style={{ paddingInlineStart: 12 + depth * 14 }}><ActivityMark size={14} /><T>{"正在读取…"}</T></div>;
  if (state.error) return <div className="file-tree-status error" role="alert" style={{ paddingLeft: 12 + depth * 14 }}>{t(state.error)}</div>;
  if (state.entries.length === 0) return depth === 0
    ? <div className="file-tree-status file-directory-empty"><ProductGlyph kind="folder" size={40} open /><T>{"空目录"}</T></div>
    : <div className="file-tree-status" style={{ paddingInlineStart: 12 + depth * 14 }}><T>{"空目录"}</T></div>;

  return state.entries.map((entry) => {
    const path = normalizePath(entry.path);
    const open = entry.is_dir && expanded.has(path);
    return <div className="file-tree-node" key={path}>
      {open ? <span className="file-tree-guide" style={{ insetInlineStart: 15 + depth * 14 }} aria-hidden="true" /> : null}
      <ContentButton
        type="button"
        role="treeitem"
        aria-level={depth + 1}
        data-tree-id={path}
        tabIndex={-1}
        aria-expanded={entry.is_dir ? open : undefined}
        aria-selected={!entry.is_dir && selectedPath === path}
        className={`file-tree-row ${selectedPath === path ? "selected" : ""}`}
        style={{ paddingInlineStart: 8 + depth * 14 }}
        title={`${path}${entry.is_dir ? "" : ` · ${formatBytes(entry.size)}`}`}
        onClick={() => entry.is_dir ? onToggle(path) : onSelect({ ...entry, path })}
      >
        <span className="file-tree-chevron">{entry.is_dir ? <ChevronRight aria-hidden="true" /> : null}</span>
        <FileGlyph file={entry} open={open} size={18} />
        <span className="file-tree-name">{entry.name}</span>
        {!entry.is_dir ? <small>{formatBytes(entry.size)}</small> : null}
      </ContentButton>
      {open ? <FileTreeItems
        directoryPath={path}
        depth={depth + 1}
        directories={directories}
        expanded={expanded}
        selectedPath={selectedPath}
        onToggle={onToggle}
        onSelect={onSelect}
      /> : null}
    </div>;
  });
}

function FilePreview({
  active,
  onRetry,
  storageKey,
  conversationId,
  file,
  kind,
  mode,
  preview,
  onModeChange,
  onReference,
}: {
  active: boolean;
  onRetry: () => void;
  storageKey: string;
  conversationId: string;
  file: FileEntry | null;
  kind: PreviewKind;
  mode: "preview" | "source";
  preview: PreviewState & { loading: boolean };
  onModeChange: (mode: "preview" | "source") => void;
  onReference: () => void;
}) {
  const t = useT();

  const markdownScroll = usePreviewScroll(storageKey, `markdown:${file?.path}`, active && !preview.loading && !preview.error);
  const iframe = useRef<HTMLIFrameElement>(null);
  const [mediaAttempt, setMediaAttempt] = useState(0);
  const [media, setMedia] = useState<{ url: string; ok: boolean } | null>(null);
  const { files, open, fileRevisions, markFileRead } = useFileWorkspace();
  const path = file?.path;
  const mediaUrl = file && (kind === "image" || kind === "pdf")
    ? `${conversationFilePreviewURL(conversationId, file.path)}?v=${encodeURIComponent([file.modified_at, file.size, fileRevisions[file.path] ?? 0, mediaAttempt].join(":"))}`
    : "";
  const mediaResult = media?.url === mediaUrl ? media : null;
  // Inventory metadata alone doesn't mean the browser has read this revision.
  const ready = mediaUrl ? mediaResult?.ok === true : !preview.loading && !preview.error;
  useEffect(() => {
    if (!active || !path || !ready) return;
    const viewed = () => { if (!document.hidden) markFileRead(path); };
    viewed();
    document.addEventListener("visibilitychange", viewed);
    return () => document.removeEventListener("visibilitychange", viewed);
  }, [active, path, ready, preview.key, markFileRead]);

  useEffect(() => {
    if (!active || kind !== "html" || mode !== "preview") return;
    const navigate = (event: MessageEvent) => {
      if (document.hidden || !iframe.current?.getClientRects().length || event.source !== iframe.current.contentWindow || event.data?.type !== "lester:preview:navigate" || typeof event.data.path !== "string") return;
      const target = files.find((item) => !item.is_dir && item.path === event.data.path);
      if (target) open(target, "preview");
    };
    window.addEventListener("message", navigate);
    return () => window.removeEventListener("message", navigate);
  }, [files, open, kind, mode, active]);
  if (!file) return <section className="file-preview empty"><ProductGlyph kind="folder" size={36} open /><strong><T>{"选择文件进行预览"}</T></strong><p><T>{"支持代码、文本、图片、PDF 和 HTML 页面。"}</T></p></section>;
  return <section className="file-preview">
    <header className="file-preview-header" title={file.path}>
      {kind === "html" || kind === "markdown" ? <SegmentedControl size="sm" label={t("文件查看方式")} value={mode}
        onChange={value => onModeChange(value === "source" ? "source" : "preview")}>
        <SegmentedControlItem value="preview" label={t("预览")} icon={<Eye />} />
        <SegmentedControlItem value="source" label={t("源码")} icon={<Code2 />} />
      </SegmentedControl> : <span className="file-preview-format"><FileGlyph file={file} />{fileExtension(file.name).toUpperCase() || t("文本")}<small>{formatBytes(file.size)}</small></span>}
      <div className="file-preview-actions">{preview.updatedAt ? <RecentFileUpdate key={preview.updatedAt} /> : null}<ContentButton type="button" className="file-ask-agent" onClick={onReference} title={t("让 Agent 修改此文件")} aria-label={t("让 Agent 修改此文件")}><MessageSquare /><span><T>{"修改"}</T></span></ContentButton>{kind === "html" ? <PublishFileButton conversationId={conversationId} path={file.path}/> : null}<FileDownload conversationId={conversationId} file={file} />{kind === "html" ? <a href={`/preview/${conversationId}?path=${encodeURIComponent(file.path)}`} target="_blank" rel="noopener noreferrer" title={t("在新页面打开 HTML 预览")} aria-label={t("在新页面预览 {0}", [file.name])}><ExternalLink /></a> : null}</div>
    </header>
    <div ref={kind === "markdown" && mode === "preview" ? markdownScroll : undefined} className={`file-preview-body ${kind}`}>
      {mediaUrl && !mediaResult ? <LoadingStatus className="preview-syncing" label={t("正在读取文件…")} /> : null}
      {mediaResult?.ok === false ? <FileError detail={kind === "image" ? t("图片无法读取") : t("预览加载失败")} onRetry={() => setMediaAttempt(value => value + 1)} /> : null}
      {preview.loading && preview.content ? <LoadingStatus className="preview-syncing" label={t("正在同步最新版本…")} /> : null}
      {preview.loading && !preview.content ? <div className="file-preview-state"><LoadingStatus label={t("正在读取文件…")} /></div> : null}
      {preview.error ? <FileError detail={preview.error} onRetry={onRetry} /> : null}
      {(!preview.loading || Boolean(preview.content)) && !preview.error && kind === "html" && mode === "preview" ? <iframe ref={iframe} title={`${file.name} preview`} srcDoc={preview.content} sandbox="allow-scripts" /> : null}
      {kind === "image" && mediaResult?.ok !== false ? <img key={mediaUrl} src={mediaUrl} alt={file.name}
        onLoad={() => setMedia({ url: mediaUrl, ok: true })} onError={() => setMedia({ url: mediaUrl, ok: false })} /> : null}
      {kind === "pdf" && mediaResult?.ok !== false ? <iframe key={mediaUrl} title={`${file.name} PDF preview`} src={mediaUrl}
        onLoad={() => setMedia({ url: mediaUrl, ok: true })} onError={() => setMedia({ url: mediaUrl, ok: false })} /> : null}
      {(!preview.loading || Boolean(preview.content)) && !preview.error && (kind === "text" || ((kind === "html" || kind === "markdown") && mode === "source")) ? <SourcePreview active={active} key={file.path} content={preview.content} fileName={file.name} filePath={file.path} storageKey={storageKey} /> : null}
      {(!preview.loading || Boolean(preview.content)) && !preview.error && kind === "markdown" && mode === "preview" ? <div className="file-markdown"><MessageContent content={preview.content} quoteSource={file.path} /></div> : null}
      {(!preview.loading || Boolean(preview.content)) && !preview.error && kind === "unsupported" ? <div className="file-preview-state"><ProductGlyph kind="document" size={28} /><strong><T>{"暂不支持预览"}</T></strong><span>{formatBytes(file.size)} <T>{"· 可在 Terminal 中打开"}</T></span></div> : null}
    </div>
  </section>;
}

function previewKind(path: string): PreviewKind {
  const extension = fileExtension(path);
  if (extension === "html" || extension === "htm") return "html";
  if (imageExtensions.has(extension)) return "image";
  if (extension === "pdf") return "pdf";
  if (extension === "md") return "markdown";
  if (textExtensions.has(extension) || !extension) return "text";
  return "unsupported";
}

function normalizePath(path: string) {
  return path.replaceAll("\\", "/").replace(/^\.\//, "");
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function RecentFileUpdate() {
  const [visible, setVisible] = useState(true);
  useEffect(() => { const timer = setTimeout(() => setVisible(false), 3000); return () => clearTimeout(timer); }, []);
  return visible ? <span className="file-updated-notice" role="status"><T>{"已更新"}</T></span> : null;
}
