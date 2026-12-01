"use client";
import { useTreeFocus } from "@astryxdesign/core/hooks";
import { Badge } from "@astryxdesign/core/Badge";
import { usePopover } from "@astryxdesign/core/Popover";
import { Spinner } from "@astryxdesign/core/Spinner";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { ActionButton, ContentButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";


/* eslint-disable @next/next/no-img-element -- Workspace images use authenticated runtime URLs and unknown dimensions. */

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ChevronDown,
  ChevronRight,
  Code2,
  Eye,
  ExternalLink,
  File as FileIcon,
  FileCode2,
  FileImage,
  FileJson,
  FileText,
  Folder,
  FolderOpen,
  LoaderCircle,
  RefreshCw,
  MessageSquare,
} from "lucide-react";
import {
  conversationFilePreviewURL,
  FileEntry,
  readConversationFile,
} from "@/lib/api";

import { useFileWorkspace, FileDownload } from "./file-workspace";
import { readView, updateView } from "@/lib/conversation-view-state";
import { usePreviewScroll } from "./use-preview-scroll";
import { PublishFileButton } from "./artifact-manager";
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

const textExtensions = new Set([
  "c", "cc", "conf", "cpp", "css", "csv", "env", "go", "h", "hpp", "ini", "java", "js", "jsx",
  "json", "log", "md", "mjs", "php", "properties", "py", "rb", "rs", "scss", "sh", "sql", "svg",
  "toml", "ts", "tsx", "txt", "xml", "yaml", "yml",
]);
const imageExtensions = new Set(["avif", "bmp", "gif", "ico", "jpeg", "jpg", "png", "webp"]);
const codeExtensions = new Set(["c", "cc", "cpp", "css", "go", "h", "hpp", "java", "js", "jsx", "mjs", "php", "py", "rb", "rs", "scss", "sh", "sql", "ts", "tsx"]);
const maxTextPreviewBytes = 768 * 1024;
const SourcePreview = dynamic(
  () => import("@/components/source-preview").then((module) => module.SourcePreview),
  {
    ssr: false,
    loading: () => <div className="file-preview-state"><LoaderCircle /><T>{"正在加载代码预览…"}</T></div>,
  },
);

export function FileExplorer({ conversationId, view = "preview", filePath, active = true }: { conversationId: string; view?: "browser" | "preview"; filePath?: string; active?: boolean }) {
  const t = useT();
  const { storageKey, directories, signature, selected: lastSelected, changes, files, loading, error, limited, open, markFileRead, panelOpen, refresh, loadDirectory, setExpanded, setReference, setPanelOpen, modes, fileRevisions, setPreviewMode: setWorkspacePreviewMode } = useFileWorkspace();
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
    const viewed = () => { if (selectedPath && panelOpen && active && !activePreview.loading && !activePreview.error && !document.hidden) markFileRead(selectedPath); };
    viewed();
    document.addEventListener("visibilitychange", viewed);
    return () => document.removeEventListener("visibilitychange", viewed);
  }, [selectedPath, panelOpen, active, activePreview.loading, activePreview.error, activePreview.key, markFileRead]);

  useEffect(() => {
    if (!selectedPath || !needsTextContent || previewTooLarge) return;
    const controller = new AbortController();
    readConversationFile(conversationId, selectedPath, controller.signal)
      .then(async (content) => selectedKind === "html" && previewMode === "preview"
        ? buildHTMLPreview(conversationId, selectedPath, content, controller.signal)
        : content)
      .then((content) => { if (!controller.signal.aborted) setPreview((previous) => ({ key: previewKey, identity, content, error: "", updatedAt: previous.identity === identity && previous.key !== previewKey ? Date.now() : undefined })); })
      .catch((reason: Error) => {
        if (reason.name !== "AbortError") setPreview({ key: previewKey, content: "", error: reason.message });
      });
    return () => controller.abort();
  }, [conversationId, identity, needsTextContent, previewAttempt, previewKey, previewMode, previewTooLarge, selectedPath, selectedKind]);

  const toggleDirectory = useCallback((path: string) => {
    setTreeExpanded((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      updateView(storageKey, { directories: [...next].slice(-64) });
      return next;
    });
    if (!directories[path]) void loadDirectory(path);
  }, [directories, loadDirectory, storageKey]);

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
        <span className="file-browser-heading"><Folder /><strong><T>{"目录"}</T></strong></span>
        {changes.length || limited ? <>
          <ActionButton {...triggerProps} ref={triggerRef} label={t("查看文件变化")} className="file-browser-changes-trigger" variant="ghost" size="sm" type="button" onClick={toggle}>
            {t("变化")}{changes.length ? ` · ${changes.length}` : ""}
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
        <ContentButton type="button" onClick={refresh} title={t("刷新文件")} aria-label={t("刷新文件")}><RefreshCw /></ContentButton>
      </header>
      <div className="file-tree-scroll" role="tree" aria-label={t("文件")} ref={treeRef} onKeyDown={handleKeyDown} onFocus={handleFocus}>
        {loading ? <div className="file-tree-status" role="status"><Spinner size="sm" shade="subtle" aria-hidden /><T>{"正在同步文件…"}</T></div> : <FileTreeItems directoryPath="" depth={0} directories={directories} expanded={expanded} selectedPath={lastSelected?.path || ""} onToggle={toggleDirectory} onSelect={selectFile} />}
      </div>
    </section> : null}
    {error ? <FileError detail={t(error)} onRetry={refresh} /> : null}
    {view === "preview" ? <div className="file-tab-panel">{filePath && !selected && !loading && !error ? <FileError detail={t("文件不存在或已删除")} onRetry={refresh} /> : <FilePreview active={active && panelOpen} key={`${selected?.path ?? "empty"}:${previewMode}`} onRetry={() => { setPreview((value) => ({ ...value, key: "", error: "" })); setPreviewAttempt((value) => value + 1); }} storageKey={storageKey} conversationId={conversationId} file={selected} kind={selectedKind} mode={previewMode} preview={activePreview} onModeChange={setPreviewMode} onReference={() => { if (selected) setReference(selected.path); setExpanded(false); setPanelOpen(false); }} />}</div> : null}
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
  const state = directories[directoryPath];
  if (!state || state.loading) return <div className="file-tree-status" role="status" style={{ paddingInlineStart: 12 + depth * 14 }}><Spinner size="sm" shade="subtle" aria-hidden /><T>{"正在读取…"}</T></div>;
  if (state.error) return <div className="file-tree-status error" style={{ paddingLeft: 12 + depth * 14 }}>{state.error}</div>;
  if (state.entries.length === 0) return <div className="file-tree-status" style={{ paddingLeft: 12 + depth * 14 }}><T>{"空目录"}</T></div>;

  return state.entries.map((entry) => {
    const path = normalizePath(entry.path);
    const open = entry.is_dir && expanded.has(path);
    return <div className="file-tree-node" key={path}>
      <ContentButton
        type="button"
        role="treeitem"
        aria-level={depth + 1}
        data-tree-id={path}
        tabIndex={-1}
        aria-expanded={entry.is_dir ? open : undefined}
        aria-selected={!entry.is_dir && selectedPath === path}
        className={`file-tree-row ${selectedPath === path ? "selected" : ""}`}
        style={{ paddingLeft: 8 + depth * 14 }}
        title={`${path}${entry.is_dir ? "" : ` · ${formatBytes(entry.size)}`}`}
        onClick={() => entry.is_dir ? onToggle(path) : onSelect({ ...entry, path })}
      >
        <span className="file-tree-chevron">{entry.is_dir ? open ? <ChevronDown /> : <ChevronRight /> : null}</span>
        <FileGlyph file={entry} open={open} />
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
  const { files, open } = useFileWorkspace();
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
  if (!file) return <section className="file-preview empty"><Eye /><strong><T>{"选择文件进行预览"}</T></strong><p><T>{"支持代码、文本、图片、PDF 和 HTML 页面。"}</T></p></section>;
  const url = `${conversationFilePreviewURL(conversationId, file.path)}?v=${encodeURIComponent(file.modified_at + ":" + file.size)}`;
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
      {preview.loading && preview.content ? <span className="preview-syncing" role="status"><T>{"正在同步最新版本…"}</T></span> : null}
      {preview.loading && !preview.content ? <div className="file-preview-state"><LoaderCircle /><T>{"正在读取文件…"}</T></div> : null}
      {preview.error ? <FileError detail={preview.error} onRetry={onRetry} /> : null}
      {(!preview.loading || Boolean(preview.content)) && !preview.error && kind === "html" && mode === "preview" ? <iframe ref={iframe} title={`${file.name} preview`} srcDoc={preview.content} sandbox="allow-scripts" /> : null}
      {(!preview.loading || Boolean(preview.content)) && !preview.error && kind === "image" ? <img src={url} alt={file.name} /> : null}
      {(!preview.loading || Boolean(preview.content)) && !preview.error && kind === "pdf" ? <iframe title={`${file.name} PDF preview`} src={url} /> : null}
      {(!preview.loading || Boolean(preview.content)) && !preview.error && (kind === "text" || ((kind === "html" || kind === "markdown") && mode === "source")) ? <SourcePreview active={active} key={file.path} content={preview.content} fileName={file.name} filePath={file.path} storageKey={storageKey} /> : null}
      {(!preview.loading || Boolean(preview.content)) && !preview.error && kind === "markdown" && mode === "preview" ? <div className="file-markdown"><MessageContent content={preview.content} quoteSource={file.path} /></div> : null}
      {(!preview.loading || Boolean(preview.content)) && !preview.error && kind === "unsupported" ? <div className="file-preview-state"><FileIcon /><strong><T>{"暂不支持预览"}</T></strong><span>{formatBytes(file.size)} <T>{"· 可在 Terminal 中打开"}</T></span></div> : null}
    </div>
  </section>;
}

export function FileGlyph({ file, open = false }: { file: Pick<FileEntry, "name" | "is_dir">; open?: boolean }) {
  if (file.is_dir) return open ? <FolderOpen className="file-kind folder" /> : <Folder className="file-kind folder" />;
  const extension = fileExtension(file.name);
  if (imageExtensions.has(extension)) return <FileImage className="file-kind image" />;
  if (extension === "json") return <FileJson className="file-kind json" />;
  if (extension === "html" || extension === "htm" || codeExtensions.has(extension)) return <FileCode2 className="file-kind code" />;
  if (textExtensions.has(extension)) return <FileText className="file-kind text" />;
  return <FileIcon className="file-kind" />;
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

function fileExtension(path: string) {
  const name = path.split("/").at(-1) || "";
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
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
