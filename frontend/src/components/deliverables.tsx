"use client";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Card } from "@astryxdesign/core/Card";
import { ContentButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";


import { useMemo, useState, type ReactNode } from "react";
import { ArrowUpRight, Eye, MessageSquare, RefreshCw } from "lucide-react";
import { ProductGlyph } from "./product-glyph";
import { ArtifactIcon } from "./workspace-icons";
import { deliverableKind } from "@/lib/deliverables";
import { FileDownload, useFileWorkspace } from "./file-workspace";
import { PublishFileButton } from "./artifact-manager";

export function Deliverables({ panel = false }: { panel?: boolean }) {
  const t = useT();

  const { files, running, runOutcome, loading, error, limited, changes, deliverables, deliverablesError, open, refresh, conversationId, setReference, setExpanded, setPanelOpen, setPanelTab } = useFileWorkspace();
  const [count, setCount] = useState(6);
  const registered = useMemo(() => new Map(deliverables.map((item) => [item.entry_path, item])), [deliverables]);
  const results = useMemo(() => files.filter((file) => !file.is_dir && (registered.has(file.path) || deliverableKind(file))).toSorted((a, b) => Number(registered.has(b.path)) - Number(registered.has(a.path)) || b.modified_at.localeCompare(a.modified_at) || a.path.localeCompare(b.path)), [files, registered]);
  if (!panel && (running || loading || !results.length)) return null;
  const updated = new Set(changes.filter((change) => change.kind !== "deleted").map((change) => change.path));
  if (!panel) return <section className="delivery-receipt" aria-label={t("任务成果")}>
    <div className="delivery-receipt-heading"><ArtifactIcon size={16} /><strong><T>{"会话成果"}</T><span>{results.length}</span></strong><small><T>{"待验收"}</T></small>
      <ContentButton type="button" onClick={() => { setPanelTab("results"); setPanelOpen(true); }}><T>{"查看会话成果"}</T><ArrowUpRight size={14} /></ContentButton>
    </div>
    <div className="delivery-receipt-files">{results.slice(0, 3).map(file => <ContentButton type="button" key={file.path} title={file.path} aria-label={t("查看 {0}", [file.name])} onClick={() => open(file, "preview")}>{registered.get(file.path)?.title || file.name}</ContentButton>)}</div>
    {error || deliverablesError ? <p className="delivery-receipt-notice" role="alert">{error ? t("成果同步失败：") : t("成果记录同步失败：")}{t(error || deliverablesError)}<ContentButton type="button" onClick={refresh}><T>{"重新同步"}</T></ContentButton></p> : null}
    {limited ? <p className="delivery-receipt-notice"><T>{"目录较大或部分读取失败，仅展示已同步范围。"}</T></p> : null}
    {runOutcome ? <p className="delivery-receipt-notice">{runOutcome === "failed" ? t("上次任务执行失败") : t("上次任务已停止")}<T>{"。已有文件可查看，完整性与内容仍需检查。"}</T></p> : null}
  </section>;
  return <section className={`deliverables ${panel ? "deliverables-panel" : ""}`} aria-label={panel ? t("会话成果") : t("任务成果")}>
    <header><h2><T>{"会话成果"}</T>{!running && results.length ? <small>{results.length}</small> : null}</h2>{panel ? <ContentButton type="button" className="deliverables-refresh" onClick={refresh} aria-label={t("刷新成果")}><RefreshCw size={16} /></ContentButton> : null}</header>
    {error ? <p className="deliverables-notice" role="alert"><T>{"成果同步失败："}</T>{t(error)}<ContentButton type="button" onClick={refresh}><T>{"重新同步"}</T></ContentButton></p> : null}
    {deliverablesError ? <p className="deliverables-notice" role="alert"><T>{"成果记录同步失败："}</T>{t(deliverablesError)}<T>{"。仍可查看已同步文件。"}</T><ContentButton type="button" onClick={refresh}><T>{"重试成果记录"}</T></ContentButton></p> : null}
    {limited ? <p className="deliverables-notice"><T>{"目录较大或部分读取失败，仅展示已同步范围；其他文件可在文件面板查找。"}</T></p> : null}
    {running ? <p className="deliverables-empty" role="status"><T>{"任务进行中，结束后整理成果。可在文件面板查看正在生成的文件。"}</T></p> : loading ? <p className="deliverables-empty" role="status"><T>{"正在同步成果…"}</T></p> : <>
      {runOutcome ? <p className="deliverables-notice">{runOutcome === "failed" ? t("上次任务执行失败") : t("上次任务已停止")}<T>{"。已有文件可查看，完整性与内容仍需检查。"}</T></p> : null}
      {!results.length ? <div className="deliverables-empty"><ArtifactIcon size={24} /><strong><T>{"还没有网页或文档成果"}</T></strong><span><T>{"生成 HTML 网页或 Markdown 文档后，会在这里集中展示。"}</T></span></div> : <div className="deliverables-grid">{results.slice(0, count).map((file) => {
        const record = registered.get(file.path);
        const kind = record?.kind ?? deliverableKind(file);
        return <Card role="article" className={`deliverable-card ${kind}`} key={record?.id ?? file.path}>
          <div className="deliverable-heading">
            <span className="deliverable-cover" aria-hidden="true"><ProductGlyph kind={kind === "html" ? "web" : "document"} size={20} /></span>
            <span className="deliverable-info"><strong>{record?.title || file.name}</strong>{(record?.title || file.name) !== file.path ? <code className="deliverable-entry">{file.path}</code> : null}{record?.summary ? <span className="deliverable-summary">{record.summary}</span> : null}<span className="deliverable-status"><span>{kind === "html" ? t("网页") : t("文档")}</span><span className="deliverable-review"><T>{"待验收"}</T></span>{updated.has(file.path) ? <span><T>{"本轮更新"}</T></span> : null}</span></span>
          </div>
          <div className="deliverable-actions">
            <div className="deliverable-main-actions">
            <ContentButton type="button" className="deliverable-open" onClick={() => open(file, "preview")} aria-label={t("预览成果 {0}", [file.name])}><Eye size={15} /><T>{"预览"}</T></ContentButton>
            <ContentButton type="button" className="deliverable-modify" onClick={() => { setReference(file.path); setExpanded(false); setPanelOpen(false); }} aria-label={t("继续修改 {0}", [file.name])}><MessageSquare size={15} /><T>{"继续修改"}</T></ContentButton>
            </div>
            <DeliverableDetails name={file.name}>
              <div className="deliverable-details">
                {record?.summary ? <p>{record.summary}</p> : null}
                <dl><div><dt><T>{"文件"}</T></dt><dd>{file.path}</dd></div><div><dt><T>{"大小"}</T></dt><dd>{formatSize(file.size)}</dd></div><div><dt><T>{"状态"}</T></dt><dd>{record ? t("已登记，内容未验收") : t("按文件类型发现，内容未验收")} <T>{"· 当前版本"}</T></dd></div></dl>
                <div className="deliverable-secondary-actions"><FileDownload conversationId={conversationId} file={file} label={t("下载")} />{kind === "html" ? <PublishFileButton conversationId={conversationId} path={file.path} /> : null}</div>
              </div>
            </DeliverableDetails>
          </div>
        </Card>;
      })}</div>}
      {results.length > count ? <ContentButton type="button" className="deliverables-more" onClick={() => setCount((value) => value + 12)}><T>{"显示更多成果（还有"}</T>{results.length - count} <T>{"个）"}</T></ContentButton> : null}
    </>}
  </section>;
}

function DeliverableDetails({ name, children }: { name: string; children: ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return <Collapsible className="deliverable-more" isOpen={open} onOpenChange={setOpen}
    trigger={<span aria-label={t("{0} 的详情与更多操作", [name])}>{t("详情与更多操作")}</span>}
    onKeyDown={event => {
      if (event.key !== "Escape" || !open || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      event.currentTarget.querySelector<HTMLElement>("button[aria-expanded]")?.focus();
    }}>{children}</Collapsible>;
}

function formatSize(size: number) {
  if (size < 1024) return `${size} B`;
  return size < 1048576 ? `${(size / 1024).toFixed(1)} KB` : `${(size / 1048576).toFixed(1)} MB`;
}
