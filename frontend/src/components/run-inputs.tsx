"use client";
import { ContentButton } from "@/components/action-button";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ListPlus, CornerDownRight, Trash2, RotateCcw, Undo2 } from "@/components/action-icons";
import { api } from "@/lib/api";
import { sameRunInput, type RunInput } from "@/lib/run-input";
import { useT } from "./i18n";
import { ConversationRecord } from "./conversation-presentation";
import "@/app/run-inputs.css";
const labels = { pending: "等待加入当前任务", queued: "等待下一任务", applied: "已加入当前任务", held: "已暂停，等待处理", started: "下一任务已开始", cancelled: "已取消" };
const isWaiting = (item: RunInput) => ["pending", "queued", "held"].includes(item.status);
const queueTrigger = ".queue-message > .astryx-collapsible-trigger";
type Receipt = RunInput & { request_digest?: string };

// The list API omits requests and limits content to 2,000 characters. Keep
// complete receipts through polling and use their original, uncut text only.
function mergeInputs(previous: RunInput[], incoming: RunInput[]) {
  const merged = new Map(previous.map(item => [item.id, item]));
  for (const item of incoming) {
    const old = merged.get(item.id);
    if (!old || item.revision > old.revision || (item.revision === old.revision && item.request && !old.request)) merged.set(item.id, item);
  }
  return [...merged.values()];
}

function matchesInput(item: Receipt, receipt: Receipt) {
  return receipt?.id === item.id && receipt.after_run_id === item.after_run_id && receipt.kind === item.kind &&
    receipt.accepted_order === item.accepted_order && Number.isSafeInteger(receipt.revision) && receipt.revision >= item.revision &&
    (!item.request_digest || receipt.request_digest === item.request_digest);
}

function canRestore(item: RunInput) {
  const request = item.request;
  return request?.id === item.id && request.run_id === item.after_run_id && request.kind === item.kind &&
    typeof request.content === "string" && Boolean(request.content.trim()) && request.content === item.content &&
    !request.attachment_ids?.length && !request.context_ids?.length && !request.references?.length &&
    request.execution_mode !== "plan";
}

export function RunInputs({ conversationId, revision, active, accepted, onRestore }: { conversationId: string; revision: number; active: boolean; accepted?: RunInput[]; onRestore: (content: string) => void }) {
  const t = useT();
  const [items, setItems] = useState<RunInput[]>([]), [error, setError] = useState(""), [actionKey, setActionKey] = useState("");
  const pending = Boolean(actionKey);
  const refresh = useRef<() => void>(() => {}), container = useRef<HTMLElement>(null);
  const submitting = useRef(false), mounted = useRef(true);
  const [actionError, setActionError] = useState("");
  const checking = useRef(new Set<string>());
  const checkRestore = useRef<RunInput | null>(null);
  const path = `/api/v1/conversations/${conversationId}/permissions/inputs`;
  const returnFocus = useRef<{ from: HTMLElement; adjacent?: string; composer: Element | null } | null>(null);
  // Show the confirmed mutation receipt immediately, before the next list poll.
  const receipts = mergeInputs(items, accepted || []);
  const latest = useRef(receipts);
  useLayoutEffect(() => { latest.current = receipts; }, [receipts]);
  const queued = receipts.filter(isWaiting).toSorted((a, b) => a.accepted_order - b.accepted_order);
  const history = receipts.filter(item => !isWaiting(item)).toReversed();
  const waiting = queued.some(item => item.status !== "held");
  useEffect(() => {
    mounted.current = true;
    const release = () => { mounted.current = false; };
    window.addEventListener("lester:session-cleared", release);
    return () => { release(); window.removeEventListener("lester:session-cleared", release); };
  }, []);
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
      try {
        const data = await api<{ inputs: RunInput[] }>(path);
        if (alive) {
          setItems(previous => mergeInputs(previous, data.inputs || []));
          setError("");
        }
      } catch { if (alive) setError("任务输入加载失败，请重试。"); } finally { loading = false; }
    };
    refresh.current = () => { void load(); };
    void load();
    const visible = () => { if (!document.hidden) void load(); };
    const timer = active || waiting ? window.setInterval(visible, 5000) : undefined;
    document.addEventListener("visibilitychange", visible);
    return () => { alive = false; if (timer) clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [path, revision, active, waiting]);
  async function inspect(item: RunInput) {
    if (item.request || checking.current.has(item.id)) return;
    checking.current.add(item.id);
    try {
      const receipt = await api<RunInput>(`${path}/${item.id}`, { cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (!matchesInput(item, receipt) || !receipt.request) throw new Error();
      if (mounted.current) setItems(previous => mergeInputs(previous, [receipt]));
    } catch {
      if (mounted.current) setError("任务输入加载失败，请重试。");
    } finally { checking.current.delete(item.id); }
  }
  async function action(item: RunInput, kind: "resume" | "cancel" | "restore", readOnly = false) {
    if (submitting.current || (kind === "restore" && !canRestore(item))) return;
    submitting.current = true;
    checkRestore.current = null;
    setActionError("");
    const from = document.activeElement;
    const row = from instanceof HTMLElement ? from.closest<HTMLElement>(".composer-queue-item") : null;
    if (kind !== "restore" && from instanceof HTMLElement && row?.dataset.inputId === item.id) {
      const index = queued.findIndex(value => value.id === item.id);
      returnFocus.current = { from, adjacent: queued[index + 1]?.id ?? queued[index - 1]?.id, composer: row.closest(".composer") };
    }
    setActionKey(`${item.id}:${kind}`);
    const url = `${path}/${item.id}`;
    const lookup = () => api<RunInput>(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    try {
      let current: RunInput;
      if (readOnly) current = await lookup();
      else {
        try {
          current = await api<RunInput>(`${url}/action`, {
            method: "POST", body: JSON.stringify({ action: kind === "restore" ? "cancel" : kind }), signal: AbortSignal.timeout(15000),
          });
        } catch {
          if (!mounted.current) return;
          current = await lookup();
        }
      }
      if (!mounted.current) return;
      const known = latest.current.find(entry => entry.id === item.id);
      if (!matchesInput(item, current) || !known || current.revision < known.revision ||
          (current.revision === known.revision && current.status !== known.status)) throw new Error();
      if (kind === "restore" && (!canRestore(current) || !sameRunInput(item.request!, current.request!))) throw new Error();
      setItems(previous => mergeInputs(previous, [current]));
      if (kind === "resume" ? !["queued", "started"].includes(current.status) : current.status !== "cancelled") {
        if (current.status === "started" || current.status === "applied") {
          setActionError(labels[current.status]);
          return;
        }
        throw new Error();
      }
      if (kind === "restore") onRestore(current.content);
    } catch {
      if (mounted.current) {
        if (kind === "restore") checkRestore.current = item;
        setActionError("操作结果未确认，请检查状态；不会自动重试。");
      }
    } finally { submitting.current = false; if (mounted.current) setActionKey(""); }
  }
  const row = (item: RunInput) => <article className="composer-queue-item" key={item.id} data-input-id={item.id}>
    {item.kind === "next" ? <ListPlus size={15} aria-hidden="true" /> : <CornerDownRight size={15} aria-hidden="true" />}
    <Collapsible className="queue-message" defaultIsOpen={false} chevronPosition="start" onOpenChange={open => { if (open) void inspect(item); }}
      trigger={<span className="queue-message-label" title={item.content}>{item.content || (item.request?.attachment_ids?.length ? t("{0} 个附件", [item.request.attachment_ids.length]) : t("排队下一任务"))}</span>}>
      {item.kind === "next" && item.request ? <small className="queue-permission">{t("权限设置")} · {t(item.request.permission_mode === "full" ? "完全访问权限" : item.request.permission_mode === "auto" ? "自动审批" : "默认权限")}</small> : null}
    </Collapsible>
    <span className={`queue-status ${item.status}`} title={t(labels[item.status])}>{t(labels[item.status])}</span>
    <div className="queue-actions">
      {item.status === "held" && item.kind === "next" ? <ContentButton type="button" disabled={pending || active} isLoading={actionKey === `${item.id}:resume`} onClick={() => void action(item, "resume")} title={t("继续排队")} aria-label={t("继续排队")}><RotateCcw size={14} /></ContentButton> : null}
      {canRestore(item) ? <ContentButton type="button" disabled={pending} isLoading={actionKey === `${item.id}:restore`} onClick={() => void action(item, "restore")} title={t("撤回到草稿")} aria-label={t("撤回到草稿")}><Undo2 size={15} /></ContentButton> : null}
      <ContentButton type="button" disabled={pending} isLoading={actionKey === `${item.id}:cancel`} onClick={() => void action(item, "cancel")} title={t("取消")} aria-label={t("取消")}><Trash2 size={14} /></ContentButton>
    </div>
  </article>;
  const notice = actionError || error;
  if (!receipts.length && !notice) return null;
  return <>
    {history.length ? <ConversationRecord slot="inputs"><Collapsible className="run-input-receipts" defaultIsOpen={false} chevronPosition="start" trigger={`${t("已处理消息")} · ${history.length}`}><div className="queue-history">{history.map(item => <article key={item.id}><header><strong>{t(item.kind === "adjust" ? "调整当前任务" : "排队下一任务")}</strong><span>{t(labels[item.status])}</span></header><p>{item.content}</p></article>)}</div></Collapsible></ConversationRecord> : null}
    {notice || queued.length ? <section className="composer-queue" ref={container} aria-label={t("任务输入与队列")}>
    {notice ? <p className="queue-error" role="alert">{t(notice)}<ContentButton type="button" disabled={pending} onClick={() => {
      if (checkRestore.current) void action(checkRestore.current, "restore", true);
      else { setActionError(""); refresh.current(); }
    }}>{t("检查状态")}</ContentButton></p> : null}
    {queued.length ? <div className="composer-queue-list" aria-live="polite" aria-relevant="additions text">
      {row(queued[0])}
      {queued.length > 1 ? <Collapsible className="queue-remainder" defaultIsOpen={false} chevronPosition="start" trigger={t("另外 {0} 条", [queued.length - 1])}>{queued.slice(1).map(row)}</Collapsible> : null}
    </div> : null}

  </section> : null}</>;
}
