"use client";
import { sourceLanguage } from "@/lib/source-language";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { LoadingStatus } from "@/components/activity-mark";
import { ContentButton } from "@/components/action-button";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { fileDiff } from "@/lib/file-diff";
import { randomId } from "@/lib/random-id";
import { useT } from "./i18n";
import { useFileWorkspace } from "./file-workspace";
type Change = { id: string; run_id: string; path: string; operation: string; status: string; before_exists: boolean; before_sha256: string; after_sha256: string; retained: boolean; rollback_status: string; before_content?: string; after_content?: string };
type Rollback = { id: string; file_change_id: string; status: string };
export function FileChanges({ conversationId, running, visible, onRestored }: {
  conversationId: string; running: boolean; visible: boolean; onRestored: () => void;
}) {
  const t = useT();
  const { storageKey } = useFileWorkspace();
  const [expanded, setExpanded] = useState(false);
  const [changes, setChanges] = useState<Change[]>([]), [error, setError] = useState("");
  const [retrying, setRetrying] = useState(false);
  const refresh = useRef<(retry?: boolean) => void>(() => {});
  useEffect(() => {
    if (!visible) return;
    let alive = true, pending = false;
    const load = async (retry = false) => {
      if (retry) setRetrying(true);
      if (pending) return;
      pending = true;
      try {
        const value = await api<{ changes: Change[] }>(`/api/v1/conversations/${conversationId}/file-changes`);
        if (alive) { setChanges(value.changes || []); setError(""); }
      } catch {
        if (alive) setError("文件审阅加载失败，请重试。");
      } finally {
        pending = false;
        if (alive) setRetrying(false);
      }
    };
    refresh.current = retry => { void load(retry); }; void load();
    const reloadVisible = () => { if (!document.hidden) void load(); };
    const timer = running ? window.setInterval(reloadVisible, 5000) : undefined;
    document.addEventListener("visibilitychange", reloadVisible);
    return () => { alive = false; if (timer) clearInterval(timer); document.removeEventListener("visibilitychange", reloadVisible); };
  }, [conversationId, running, visible]);
  if (!changes.length && !error) return null;
  return <>
    {error ? <p className="conversation-records-error" role="alert">
      {t(error)}<ContentButton type="button" disabled={retrying} isLoading={retrying} loadingLabel={t("正在加载…")} onClick={() => refresh.current(true)}>{t("重试")}</ContentButton>
    </p> : null}
    {changes.length ? <Collapsible className="file-changes" isOpen={expanded} onOpenChange={setExpanded} chevronPosition="start" trigger={`${t("文件修改审阅")} · ${changes.length}`}>
      <p>{t("记录 Agent 写入和编辑工具的实际文件变化；不包含命令或外部操作的撤销。")}</p>
      {changes.map(change => <ChangeCard key={change.id} change={change} conversationId={conversationId} active={running}
        visible={visible && expanded} receiptKey={`lester.view.v1.rollback.${storageKey}.${change.id}`}
        onRefresh={() => { refresh.current(); onRestored(); }} />)}
    </Collapsible> : null}
  </>;
}
// Keep only the request ID in the account's tab-local view scope. Closing a
// file tab or reloading must not turn a lost response into another write.
function pendingReceipt(key: string) {
  try {
    const id = window.sessionStorage.getItem(key);
    return id && /^[0-9a-f-]{36}$/i.test(id) ? id : undefined;
  } catch { return undefined; }
}

function ChangeCard({ change, conversationId, active, visible, receiptKey, onRefresh }: {
  change: Change; conversationId: string; active: boolean; visible: boolean; receiptKey: string; onRefresh: () => void;
}) {
  const t = useT();
  const [full, setFull] = useState<Change>(), [error, setError] = useState(""), [busy, setBusy] = useState(false), [confirm, setConfirm] = useState(false);
  const [opened, setOpened] = useState(false), [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const [attempt, setAttempt] = useState(() => pendingReceipt(receiptKey));
  const path = `/api/v1/conversations/${conversationId}/file-changes/${change.id}`;
  // Invalidate the confirmation before the next visible render. Never
  // retain a destructive action across a collapsed card or a new run.
  if (confirm && (!visible || !opened || active)) setConfirm(false);
  useEffect(() => {
    if (!visible || !opened) return;
    const controller = new AbortController();
    const read = async () => {
      setLoading(true);
      try {
        const next = await api<Change>(path, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setFull(previous => previous?.status === "confirmed" && next.status !== "confirmed" ? previous
          : previous?.rollback_status === "completed" ? { ...next, rollback_status: "completed" } : next);
        setError("");
      } catch {
        if (!controller.signal.aborted) setError("文件审阅加载失败，请重试。");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void read();
    return () => controller.abort();
  }, [path, opened, visible, change.status, change.rollback_status, revision]);
  const diff = useMemo(() => full?.before_content !== undefined && full.after_content !== undefined ? fileDiff(full.before_content, full.after_content) : undefined, [full]);
  const current = full || change;
  const uncertain = Boolean(attempt) || ["pending", "unknown"].includes(current.rollback_status);
  const canRestore = !uncertain && !error && current.status === "confirmed" && current.retained && current.before_exists
    && current.before_content !== undefined && current.after_content !== undefined && current.rollback_status !== "completed";

  function settle(id: string) {
    try { if (pendingReceipt(receiptKey) === id) window.sessionStorage.removeItem(receiptKey); } catch { /* Tab storage may be unavailable. */ }
    setAttempt(undefined);
  }
  async function restoreOrCheck(checkOnly: boolean) {
    if (busy || loading || !visible || !opened) return;
    if (!checkOnly && (active || !confirm || !canRestore)) return;
    const pending = attempt ?? pendingReceipt(receiptKey);
    if (checkOnly && !pending) { setRevision(value => value + 1); return; }
    const id = pending ?? randomId();
    setBusy(true); setConfirm(false); setError(""); setAttempt(id);
    const inspect = () => api<Rollback>(`${path}/rollback/${id}`);
    try {
      let receipt: Rollback;
      if (pending) receipt = await inspect();
      else {
        try { window.sessionStorage.setItem(receiptKey, id); } catch { /* The mounted card retains its request ID. */ }
        try { receipt = await api<Rollback>(`${path}/rollback`, { method: "POST", body: JSON.stringify({ id }) }); }
        catch (reason) {
          // Only an explicit rejection is known to have made no change.
          if (reason instanceof ApiError && [400, 401, 403, 404, 409].includes(reason.status)) {
            settle(id);
            setError("当前文件或任务状态不允许恢复；原文件不会被强行覆盖。");
            return;
          }
          receipt = await inspect();
        }
      }
      if (receipt.id !== id || receipt.file_change_id !== change.id) return;
      if (receipt.status !== "completed" && receipt.status !== "conflict") return;
      setFull(previous => previous ? { ...previous, rollback_status: receipt.status } : previous);
      settle(id);
      onRefresh();
    } catch {
      // The original receipt is still unresolved. Checking it is read-only.
    } finally { setBusy(false); }
  }
  function download() {
    if (!full) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(full, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = `lester-file-review-${change.id}.json`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <Collapsible className="file-change-card" isOpen={opened} onOpenChange={setOpened} trigger={<span className="file-change-label"><code>{change.path}</code><span>{t(change.status === "confirmed" ? change.before_exists ? "已修改" : "已创建" : "写入结果未确认")}</span></span>}>
    {full ? <><small>SHA-256 {full.before_sha256 || "∅"} → {full.after_sha256 || "?"}</small>{full.status === "confirmed" && full.retained && full.before_content !== undefined && full.after_content !== undefined ? <>
      {diff ? <CodeBlock className="file-diff" title={t("实际文件差异")} aria-label={t("实际文件差异")}
        code={diff.map(line => `${{ added: "+", removed: "-", context: " " }[line.kind]}${line.text}`).join("\n")} language={sourceLanguage(change.path)} hasLanguageLabel={false} isDiff width="100%" maxHeight={360} /> : <div className="file-change-panes"><CodeBlock title={t("修改前")} code={full.before_content ?? ""} language={sourceLanguage(change.path)} width="100%" maxHeight={320} />
        <CodeBlock title={t("修改后")} code={full.after_content ?? ""} language={sourceLanguage(change.path)} width="100%" maxHeight={320} /></div>}
      <ContentButton type="button" onClick={download}>{t("导出审阅记录")}</ContentButton>
    </> : <p>{t(full.status === "confirmed" ? "未保留可比较文本。只有已确认且保留完整文本的修改才支持差异和恢复。" : "原工具写入尚未确认，不能显示实际差异或恢复文件。")}</p>}
    {!full.before_exists ? <p>{t("新文件暂不支持撤回删除。")}</p> : null}
    {!uncertain && current.rollback_status === "completed" ? <p role="status">{t("已恢复修改前的文件内容")}</p> : null}
    {!uncertain && current.rollback_status === "conflict" ? <p role="status">{t("文件已再次修改，未执行恢复。")}</p> : null}
    {canRestore ? <ContentButton type="button" disabled={active || busy || loading} onClick={() => setConfirm(true)} title={active ? t("请先结束当前任务，再恢复文件。") : undefined}>{t("撤回此文件修改")}</ContentButton> : null}
    {confirm && canRestore ? <div className="file-restore-confirm"><p>{t("只恢复此文件的原始内容；文件再次修改时会拒绝，不会撤销命令、网络操作或其他文件。")}</p><ContentButton type="button" disabled={busy || loading || active} onClick={() => void restoreOrCheck(false)}>{t("确认恢复")}</ContentButton><ContentButton type="button" disabled={busy} onClick={() => setConfirm(false)}>{t("取消")}</ContentButton></div> : null}
    </> : null}
    {busy || (loading && !full && !error && !uncertain) ? <p><LoadingStatus label={t("正在加载…")} /></p> : null}
    {!busy && (error || uncertain) ? <p role="alert">
      {t(error || "恢复结果未确认；不会重复执行，也不会根据相同内容推断成功。")}
      <ContentButton type="button" disabled={loading} isLoading={loading} loadingLabel={t("正在加载…")} onClick={() => void restoreOrCheck(true)}>{t("检查状态")}</ContentButton>
    </p> : null}
  </Collapsible>;
}
