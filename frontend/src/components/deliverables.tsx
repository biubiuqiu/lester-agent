"use client";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { LoadingStatus } from "@/components/activity-mark";
import { ActionButton, ContentButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";
import { useMemo, useState, type ReactNode } from "react";
import { ChevronRight, MessageSquare, RefreshCw } from "@/components/action-icons";
import { ProductGlyph } from "./product-glyph";
import { fileKind } from "@/lib/file-kind";
import { ArtifactIcon } from "./workspace-icons";
import { deliverableKind } from "@/lib/deliverables";
import { FileDownload, useFileWorkspace } from "./file-workspace";
import { PublishFileButton } from "./artifact-manager";

export function Deliverables({ panel = false }: { panel?: boolean }) {
  const t = useT();

  const { files, running, runOutcome, loading, refreshing, error, limited, changes, deliverables, deliverablesError, open, refresh, conversationId, setReference, setExpanded, setPanelOpen, setPanelTab } = useFileWorkspace();
  const [count, setCount] = useState(6);
  const registered = useMemo(() => new Map(deliverables.map((item) => [item.entry_path, item])), [deliverables]);
  const results = useMemo(() => files.filter((file) => !file.is_dir && (registered.has(file.path) || deliverableKind(file))).toSorted((a, b) => Number(registered.has(b.path)) - Number(registered.has(a.path)) || b.modified_at.localeCompare(a.modified_at) || a.path.localeCompare(b.path)), [files, registered]);
  if (!panel && (running || loading || !results.length)) return null;
  if (!panel) {
    const file = results.length === 1 ? results[0] : null;
    const record = file ? registered.get(file.path) : null;
    const title = record?.title || file?.name || t("会话成果");
    return <section className="delivery-receipt" aria-label={t("任务成果")}>
      <ContentButton type="button" className="delivery-receipt-button" title={file?.path} aria-label={file ? t("查看 {0}", [title]) : t("查看会话成果")} onClick={() => {
        if (file) { open(file, "preview"); return; }
        setPanelTab("results");
        setPanelOpen(true);
      }}>
        {file ? <ProductGlyph kind={(record?.kind ?? deliverableKind(file)) === "html" ? "web" : fileKind(file.name)} size={18} /> : <ArtifactIcon size={18} />}
        <span className="delivery-receipt-title">{title}</span>
        {file ? null : <Text type="supporting" color="secondary">{results.length}</Text>}
        <ChevronRight size={16} aria-hidden="true" />
      </ContentButton>
      {error || deliverablesError ? <p className="delivery-receipt-notice" role="alert">{error ? t("成果同步失败：") : t("成果记录同步失败：")}{t(error || deliverablesError)}<ContentButton type="button" disabled={refreshing} isLoading={refreshing} loadingLabel={t("正在同步成果…")} onClick={refresh}><T>{"重新同步"}</T></ContentButton></p> : null}
      {limited ? <p className="delivery-receipt-notice"><T>{"目录较大或部分读取失败，仅展示已同步范围。"}</T></p> : null}
      {runOutcome ? <p className="delivery-receipt-notice">{runOutcome === "failed" ? t("上次任务执行失败") : t("上次任务已停止")}<T>{"。已有文件可查看，完整性与内容仍需检查。"}</T></p> : null}
    </section>;
  }
  const updated = new Set(changes.filter((change) => change.kind !== "deleted").map((change) => change.path));
  return <section className="deliverables deliverables-panel" aria-label={t("会话成果")}>
    <header><Text as="h2" type="large" weight="semibold">{t("会话成果")}</Text><ActionButton type="button" size="sm" variant="ghost" isIconOnly isDisabled={loading || refreshing} isLoading={refreshing} loadingLabel={t("正在同步成果…")} onClick={refresh} label={t("刷新成果")} icon={<RefreshCw size={16} />} /></header>
    {error ? <p className="deliverables-notice" role="alert"><T>{"成果同步失败："}</T>{t(error)}<ContentButton type="button" disabled={refreshing} onClick={refresh}><T>{"重新同步"}</T></ContentButton></p> : null}
    {deliverablesError ? <p className="deliverables-notice" role="alert"><T>{"成果记录同步失败："}</T>{t(deliverablesError)}<T>{"。仍可查看已同步文件。"}</T><ContentButton type="button" disabled={refreshing} onClick={refresh}><T>{"重试成果记录"}</T></ContentButton></p> : null}
    {limited ? <p className="deliverables-notice"><T>{"目录较大或部分读取失败，仅展示已同步范围；其他文件可在文件面板查找。"}</T></p> : null}
    {running ? <p className="deliverables-empty" role="status"><T>{"任务进行中，结束后整理成果。可在文件面板查看正在生成的文件。"}</T></p> : loading ? <p className="deliverables-empty"><LoadingStatus label={t("正在同步成果…")} /></p> : <>
      {runOutcome ? <p className="deliverables-notice">{runOutcome === "failed" ? t("上次任务执行失败") : t("上次任务已停止")}<T>{"。已有文件可查看，完整性与内容仍需检查。"}</T></p> : null}
      {!results.length ? <div className="deliverables-empty"><ArtifactIcon size={24} /><strong><T>{"还没有网页或文档成果"}</T></strong><span><T>{"生成 HTML 网页或 Markdown 文档后，会在这里集中展示。"}</T></span></div> : <div className="deliverables-grid">{results.slice(0, count).map((file) => {
        const record = registered.get(file.path);
        const kind = record?.kind ?? deliverableKind(file);
        return <Card role="article" className="deliverable-card" padding={3} key={record?.id ?? file.path}>
          <div className="deliverable-heading">
            <ProductGlyph kind={kind === "html" ? "web" : fileKind(file.name)} size={20} />
            <Text type="label" className="deliverable-title">{record?.title || file.name}</Text>
            <ActionButton type="button" size="sm" variant="ghost" onClick={() => open(file, "preview")} label={t("预览成果 {0}", [file.name])}>{t("预览")}</ActionButton>
          </div>
          <DeliverableDetails name={file.name}>
            <div className="deliverable-details">
              {record?.summary ? <p>{record.summary}</p> : null}
              <dl><div><dt><T>{"文件"}</T></dt><dd className="deliverable-entry">{file.path}</dd></div><div><dt><T>{"大小"}</T></dt><dd>{formatSize(file.size)}</dd></div><div><dt><T>{"状态"}</T></dt><dd>{record ? t("已登记，内容未验收") : t("按文件类型发现，内容未验收")} <T>{"· 当前版本"}</T>{updated.has(file.path) ? <> · <T>{"本轮更新"}</T></> : null}</dd></div></dl>
              <div className="deliverable-secondary-actions">
                <ActionButton type="button" size="sm" variant="ghost" label={t("继续修改 {0}", [file.name])} icon={<MessageSquare size={15} />} onClick={() => { setReference(file.path); setExpanded(false); setPanelOpen(false); }}>{t("继续修改")}</ActionButton>
                <FileDownload conversationId={conversationId} file={file} label={t("下载")} />{kind === "html" ? <PublishFileButton conversationId={conversationId} path={file.path} /> : null}
              </div>
            </div>
          </DeliverableDetails>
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
    trigger={<Text type="supporting" color="secondary" aria-label={t("{0} 的详情与更多操作", [name])}>{t("详情与更多操作")}</Text>}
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
