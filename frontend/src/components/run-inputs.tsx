"use client";
import { ContentButton } from "@/components/action-button";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useEffect, useRef, useState } from "react";
import { ListPlus, CornerDownRight, Trash2, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import type { RunInput } from "@/lib/run-input";
import { useT } from "./i18n";
import { ConversationRecord } from "./conversation-presentation";
import "@/app/run-inputs.css";
const labels = { pending: "等待加入当前任务", queued: "等待下一任务", applied: "已加入当前任务", held: "已暂停，等待处理", started: "下一任务已开始", cancelled: "已取消" };
const isWaiting = (item: RunInput) => ["pending", "queued", "held"].includes(item.status);
const queueTrigger = ".queue-message > .astryx-collapsible-trigger";
export function RunInputs({ conversationId, revision, active, accepted, onRestore }: { conversationId: string; revision: number; active: boolean; accepted?: RunInput[]; onRestore: (content: string) => void }) {
  const t = useT();
  const [items, setItems] = useState<RunInput[]>([]), [error, setError] = useState(""), [actionKey, setActionKey] = useState("");
  const pending = Boolean(actionKey);
  const refresh = useRef<() => void>(() => {}), container = useRef<HTMLElement>(null);
  const submitting = useRef(false), mounted = useRef(true);
  const returnFocus = useRef<{ from: HTMLElement; adjacent?: string; composer: Element | null } | null>(null);
  // Show the confirmed mutation receipt immediately, before the next list poll.
  const merged = new Map(items.map(item => [item.id, item]));
  for (const item of accepted || []) { const old = merged.get(item.id); if (!old || item.revision > old.revision) merged.set(item.id, item); }
  const receipts = [...merged.values()];
  const queued = receipts.filter(isWaiting).toSorted((a, b) => a.accepted_order - b.accepted_order);
  const history = receipts.filter(item => !isWaiting(item)).toReversed();
  const waiting = queued.some(item => item.status !== "held");
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (pending || !returnFocus.current) return;
    const previous = returnFocus.current;
    returnFocus.current = null;
    // The user may have moved into the draft while cancellation was pending.
    // Only bridge focus that was actually lost with the removed queue control.
    if (previous.from.isConnected || document.activeElement !== document.body) return;
    const rows = [...container.current?.querySelectorAll<HTMLElement>(".composer-queue-item") ?? []];
    const adjacent = rows.find(row => row.dataset.inputId === previous.adjacent);
    const bounds = container.current?.querySelector(".composer-queue-list")?.getBoundingClientRect();
    const visible = (element: HTMLElement | undefined) => {
      const rect = element?.querySelector(queueTrigger)?.getBoundingClientRect();
      return !!rect?.width && !!bounds && rect.top >= Math.max(0, bounds.top) - 1 && rect.bottom <= Math.min(innerHeight, bounds.bottom) + 1;
    };
    const row = visible(adjacent) ? adjacent : rows.find(visible);
    const target = row?.querySelector<HTMLElement>(queueTrigger) ?? (previous.composer?.isConnected ? previous.composer.querySelector<HTMLElement>('.astryx-chat-composer [role="textbox"]') : null);
    target?.focus({ preventScroll: true });
  }, [pending, items, accepted]);
  useEffect(() => {
    let alive = true, loading = false;
    const load = async () => {
      if (loading) return;
      loading = true;
      try { const data = await api<{ inputs: RunInput[] }>(`/api/v1/conversations/${conversationId}/permissions/inputs`); if (alive) { setItems(previous => { const merged = new Map(previous.map(item => [item.id, item])); for (const item of data.inputs || []) { const old = merged.get(item.id); if (!old || item.revision >= old.revision) merged.set(item.id, item); } return [...merged.values()]; }); setError(""); } } catch { if (alive) setError(t("任务输入加载失败，请重试。")); } finally { loading = false; }
    };
    refresh.current = () => { void load(); };
    void load();
    const visible = () => { if (!document.hidden) void load(); };
    const timer = active || waiting ? window.setInterval(visible, 5000) : undefined;
    document.addEventListener("visibilitychange", visible);
    return () => { alive = false; if (timer) clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [conversationId, revision, active, t, waiting]);
  async function action(item: RunInput, kind: "resume" | "cancel") {
    if (submitting.current) return;
    submitting.current = true;
    const from = document.activeElement;
    const row = from instanceof HTMLElement ? from.closest<HTMLElement>(".composer-queue-item") : null;
    if (from instanceof HTMLElement && row?.dataset.inputId === item.id) {
      const index = queued.findIndex(value => value.id === item.id);
      returnFocus.current = { from, adjacent: queued[index + 1]?.id ?? queued[index - 1]?.id, composer: row.closest(".composer") };
    }
    setActionKey(`${item.id}:${kind}`);
    try {
      let current: RunInput;
      try { current = await api<RunInput>(`/api/v1/conversations/${conversationId}/permissions/inputs/${item.id}/action`, { method: "POST", body: JSON.stringify({ action: kind }) }); }
      catch { current = await api<RunInput>(`/api/v1/conversations/${conversationId}/permissions/inputs/${item.id}`); if (kind === "cancel" ? current.status !== "cancelled" : !["queued", "started"].includes(current.status)) throw new Error(); }
      if (mounted.current) { setItems(previous => [...previous.filter(old => old.id !== current.id), previous.find(old => old.id === current.id && old.revision > current.revision) || current]); setError(""); }
    } catch { if (mounted.current) setError(t("操作结果未确认，请检查状态；不会自动重试。")); } finally { submitting.current = false; if (mounted.current) setActionKey(""); }
  }
  const row = (item: RunInput) => <article className="composer-queue-item" key={item.id} data-input-id={item.id}>
    {item.kind === "next" ? <ListPlus size={15} aria-hidden="true" /> : <CornerDownRight size={15} aria-hidden="true" />}
    <Collapsible className="queue-message" defaultIsOpen={false} chevronPosition="start"
      trigger={<span className="queue-message-label" title={item.content}>{item.content || (item.request?.attachment_ids?.length ? t("{0} 个附件", [item.request.attachment_ids.length]) : t("排队下一任务"))}</span>}>
      {item.kind === "next" ? <small className="queue-permission">{t("权限设置")} · {t(item.request?.permission_mode === "full" ? "完全访问权限" : item.request?.permission_mode === "auto" ? "自动审批" : "默认权限")}</small> : null}
    </Collapsible>
    <span className={`queue-status ${item.status}`} title={t(labels[item.status])}>{t(labels[item.status])}</span>
    <div className="queue-actions">
      {item.status === "held" && item.kind === "next" ? <ContentButton type="button" disabled={pending || active} isLoading={actionKey === `${item.id}:resume`} onClick={() => void action(item, "resume")} title={t("继续排队")} aria-label={t("继续排队")}><RotateCcw size={14} /></ContentButton> : null}
      {item.status === "held" && item.kind === "adjust" ? <ContentButton type="button" disabled={pending} isLoading={actionKey === `${item.id}:restore`} onClick={async () => { if (submitting.current) return; submitting.current = true; setActionKey(`${item.id}:restore`); try { const current = await api<RunInput>(`/api/v1/conversations/${conversationId}/permissions/inputs/${item.id}`); if (mounted.current) onRestore(current.content); } catch { if (mounted.current) setError(t("任务输入加载失败，请重试。")); } finally { submitting.current = false; if (mounted.current) setActionKey(""); } }} title={t("放回草稿")} aria-label={t("放回草稿")}><CornerDownRight size={14} /></ContentButton> : null}
      <ContentButton type="button" disabled={pending} isLoading={actionKey === `${item.id}:cancel`} onClick={() => void action(item, "cancel")} title={t("取消")} aria-label={t("取消")}><Trash2 size={14} /></ContentButton>
    </div>
  </article>;
  if (!receipts.length && !error) return null;
  return <>
    {history.length ? <ConversationRecord slot="inputs"><Collapsible className="run-input-receipts" defaultIsOpen={false} chevronPosition="start" trigger={`${t("已处理消息")} · ${history.length}`}><div className="queue-history">{history.map(item => <article key={item.id}><header><strong>{t(item.kind === "adjust" ? "调整当前任务" : "排队下一任务")}</strong><span>{t(labels[item.status])}</span></header><p>{item.content}</p></article>)}</div></Collapsible></ConversationRecord> : null}
    {error || queued.length ? <section className="composer-queue" ref={container} aria-label={t("任务输入与队列")}>
    {error ? <p className="queue-error" role="alert">{error}<ContentButton type="button" onClick={() => refresh.current()}>{t("检查状态")}</ContentButton></p> : null}
    {queued.length ? <div className="composer-queue-list" aria-live="polite" aria-relevant="additions text">
      {row(queued[0])}
      {queued.length > 1 ? <Collapsible className="queue-remainder" defaultIsOpen={false} chevronPosition="start" trigger={t("另外 {0} 条", [queued.length - 1])}>{queued.slice(1).map(row)}</Collapsible> : null}
    </div> : null}

  </section> : null}</>;
}
