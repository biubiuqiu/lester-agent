"use client";
import { NativeSelect } from "@/components/ui/native-select";
import { Card } from "@astryxdesign/core/Card";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { usePopover } from "@astryxdesign/core/Popover";
import { ActivityMark, LoadingStatus } from "@/components/activity-mark";

import { ChatDraftInput, DraftSendButton } from "./chat-draft-input";
import { FormField } from "@/components/form-field";
import { ActionButton, ContentButton } from "@/components/action-button";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ChatLayout, ChatComposer, ChatMessage, ChatMessageBubble, ChatMessageList, ChatSystemMessage } from "@astryxdesign/core/Chat";
import Link from "next/link";
import { ArrowUpRight, Brain, Undo2, SlidersHorizontal, Minus } from "@/components/action-icons";
import { api, ApiError, type Deployment, type Project, type UserProfile } from "@/lib/api";
import { readView, updateView, viewKey } from "@/lib/conversation-view-state";
import { mergePersonalTurns, readPersonal, type PersonalInbox as InboxSnapshot, type PersonalState, type PersonalTask, type PersonalTurn } from "@/lib/personal";
import { randomId } from "@/lib/random-id";
import { useI18n } from "./i18n";
import { MessageContent } from "./message-content";
import { SpeechComposer } from "./speech-input";
import { PersonalInbox } from "./personal-inbox";
import { BrandMark } from "./brand";

export function PersonalAssistant({ user, projects, deployments, revision, memoryRevision, onOpenMemory, onMemoryChanged, active, onClose, onActivity, onDelegated }: { user: UserProfile; projects: Project[]; deployments: Deployment[]; revision: number; memoryRevision: number; onOpenMemory: () => void; onMemoryChanged: () => void; active: boolean; onClose: () => void; onActivity: (busy: boolean) => void; onDelegated: () => void }) {
  const { t } = useI18n();
  const key = viewKey(user.user_id, user.workspace_id, "personal");
  const settingsLabel = t("助理设置");
  const { triggerRef, triggerProps, toggle, hide, render } = usePopover({ dialogLabel: settingsLabel, isModal: false, hasCloseButton: false, padding: 4 });
  useEffect(() => { if (!active) hide(); }, [active, hide]);
  const [text, setText] = useState(() => readView(key).text);
  const [project, setProject] = useState(() => readView(key).personalProject);
  const [model, setModel] = useState(() => readView(key).personalModel || deployments.find(item => item.is_default)?.id || deployments[0]?.id || "");
  const selectedModel = deployments.some(item => item.id === model) ? model : deployments.find(item => item.is_default)?.id || deployments[0]?.id || "";
  const selectedProject = projects.some(item => item.id === project) ? project : "";
  const [state, setState] = useState<PersonalState | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(() => readView(key).personalPending);
  const [busy, setBusy] = useState(false), [checking, setChecking] = useState(false), [historyBusy, setHistoryBusy] = useState(false);
  const mounted = useRef(true), sending = useRef(false), scroll = useRef<HTMLDivElement>(null), follow = useRef(true), input = useRef<HTMLDivElement>(null);
  const loadedRevision = useRef(revision);
  const loadedMemoryRevision = useRef(memoryRevision);
  const readGeneration = useRef(0);
  const taskRead = useRef<{ generation: number; controller: AbortController | null }>({ generation: 0, controller: null });
  const latestTasks = useRef<{ generation: number; tasks: PersonalTask[]; inbox?: InboxSnapshot } | null>(null);
  const activeRef = useRef(active);
  useEffect(() => { onActivity(busy); }, [busy, onActivity]);
  useEffect(() => {
    activeRef.current = active;
    if (!active) return;
    input.current?.focus({ preventScroll: true });
    if (follow.current && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [active]);
  useEffect(() => { mounted.current = true; const reads = taskRead.current; return () => { mounted.current = false; reads.controller?.abort(); }; }, []);
  const draft = (value: string) => { setText(value); updateView(key, { text: value }); };
  const refresh = useCallback(async (signal?: AbortSignal) => {
    const generation = ++readGeneration.current;
    const taskGeneration = latestTasks.current?.generation ?? 0;
    const next = await readPersonal(undefined, signal);
    if (mounted.current && !signal?.aborted && generation === readGeneration.current) {
      const newerTasks = latestTasks.current && latestTasks.current.generation > taskGeneration ? latestTasks.current : null;
      setState(previous => ({ ...next, ...(newerTasks ? { tasks: newerTasks.tasks, inbox: newerTasks.inbox } : {}), turns: mergePersonalTurns(previous?.turns ?? [], next.turns), has_more: previous && previous.turns.length > next.turns.length ? previous.has_more : next.has_more }));
    }
  }, []);
  const refreshTasks = useCallback(async () => {
    taskRead.current.controller?.abort();
    const controller = new AbortController(), generation = ++taskRead.current.generation;
    taskRead.current.controller = controller;
    try {
      const next = await api<{ tasks: PersonalTask[]; inbox?: InboxSnapshot }>("/api/v1/personal/tasks", { signal: controller.signal });
      if (mounted.current && !controller.signal.aborted && generation === taskRead.current.generation) {
        latestTasks.current = { ...next, generation };
        setState(previous => previous ? { ...previous, tasks: next.tasks, inbox: next.inbox } : previous);
      }
    } catch {
      if (mounted.current && !controller.signal.aborted && generation === taskRead.current.generation) setError("任务进展同步失败，请检查状态");
    }
  }, []);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    void refresh(controller.signal).then(() => { if (!controller.signal.aborted) setError(""); }).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "个人助理加载失败，请稍后检查状态"); });
    return () => controller.abort();
  }, [active, refresh]);
  useEffect(() => {
    if (loadedRevision.current === revision) return;
    loadedRevision.current = revision;
    void refreshTasks();
  }, [revision, refreshTasks]);
  useEffect(() => {
    if (loadedMemoryRevision.current === memoryRevision) return;
    loadedMemoryRevision.current = memoryRevision;
    void refresh().catch(() => { if (mounted.current) setError("个人助理加载失败，请稍后检查状态"); });
  }, [memoryRevision, refresh]);
  useEffect(() => {
    const receive = (detail: unknown) => {
      if (!detail || typeof detail !== "object") return;
      const scope = detail as { userId?: string; workspaceId?: string };
      if (scope.userId === user.user_id && scope.workspaceId === user.workspace_id) void refreshTasks();
    };
    const read = (event: Event) => receive((event as CustomEvent).detail);
    let channel: BroadcastChannel | undefined;
    try { channel = new BroadcastChannel(`lester.conversation-read.v1.${user.user_id}.${user.workspace_id}`); channel.onmessage = event => receive(event.data); } catch { /* Opening again still refreshes when cross-tab messaging is unavailable. */ }
    window.addEventListener("lester:conversation-read", read);
    return () => { window.removeEventListener("lester:conversation-read", read); channel?.close(); };
  }, [user.user_id, user.workspace_id, refreshTasks]);
  useEffect(() => { if (follow.current && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight; }, [state?.turns, busy]);
  useEffect(() => {
    const sync = (event: StorageEvent) => { if (event.key === `lester.draft.v1.${key}`) { const saved = readView(key); setText(saved.text); setPending(saved.personalPending); setProject(saved.personalProject); setModel(saved.personalModel); } };
    window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync);
  }, [key]);
  useEffect(() => {
    const reload = () => {
      if (!activeRef.current || document.visibilityState !== "visible") return;
      // Returning from another device/tab reconciles read state from PostgreSQL;
      // it does not depend on a same-browser broadcast or start a polling loop.
      void refreshTasks();
      void refresh().catch(() => { if (mounted.current) setError("任务进展同步失败，请检查状态"); });
    };
    window.addEventListener("focus", reload); document.addEventListener("visibilitychange", reload);
    return () => { window.removeEventListener("focus", reload); document.removeEventListener("visibilitychange", reload); };
  }, [refresh, refreshTasks]);
  const accept = (turn: PersonalTurn) => {
    if (!mounted.current) return;
    if (turn.changes.length) onMemoryChanged();
    readGeneration.current++;
    setState(previous => previous ? { ...previous, turns: mergePersonalTurns(previous.turns, [turn]) } : previous);
    if (turn.status !== "pending" && readView(key).personalPending === turn.id) {
      updateView(key, { personalPending: "" }); setPending("");
      if (turn.status === "completed" && readView(key).text.trim() === turn.content.trim()) { updateView(key, { text: "" }); setText(""); }
    }
  };
  async function check() {
    if (checking) return;
    setChecking(true);
    try {
      if (!pending) {
        await refresh();
        if (mounted.current) setError("");
        return;
      }
      const turn = await api<PersonalTurn>(`/api/v1/personal/messages/${pending}`);
      accept(turn);
      if (turn.status === "pending") setError("Lester 仍在回复，可以稍后检查状态。");
      else { setError(""); await refresh(); onDelegated(); }
    } catch (reason) {
      if (!mounted.current) return;
      if (pending && reason instanceof ApiError && reason.status === 404) { updateView(key, { personalPending: "" }); setPending(""); setError("服务器未收到这条消息，草稿已保留，请重新发送。"); }
      else setError(reason instanceof Error ? reason.message : "个人助理加载失败，请稍后检查状态");
    } finally { if (mounted.current) setChecking(false); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current || pending || !state || !text.trim() || !deployments.length) return;
    sending.current = true; setBusy(true); setError(""); follow.current = true;
    const id = randomId();
    updateView(key, { personalPending: id }); setPending(id);
    try {
      const turn = await api<PersonalTurn>("/api/v1/personal/messages", { method: "POST", body: JSON.stringify({ id, content: text.trim(), model_id: selectedModel, project_id: selectedProject || null }) });
      accept(turn);
      try { await refresh(); if (turn.task) onDelegated(); }
      catch { if (mounted.current) setError("消息已保存，列表刷新失败，请检查状态。"); }
    } catch (reason) {
      if (mounted.current) {
        // Only reads recover uncertain acceptance. Never POST automatically.
        try {
          const turn = await api<PersonalTurn>(`/api/v1/personal/messages/${id}`); accept(turn);
          if (turn.status === "completed") {
            try { await refresh(); if (mounted.current && turn.task) onDelegated(); }
            catch { if (mounted.current) setError("消息已保存，列表刷新失败，请检查状态。"); }
            return;
          }
        }
        catch (readError) { if (readError instanceof ApiError && readError.status === 404) { updateView(key, { personalPending: "" }); setPending(""); } }
        setError(reason instanceof Error ? reason.message : "个人助理暂时无法回复，本次未执行任务");
      }
    } finally { sending.current = false; if (mounted.current) { setBusy(false); if (activeRef.current && (document.activeElement === document.body || input.current?.closest(".personal-assistant")?.contains(document.activeElement))) input.current?.focus({ preventScroll: true }); } }
  }
  async function older() {
    if (!state?.turns.length || historyBusy) return;
    setHistoryBusy(true); setError(""); const node = scroll.current, oldHeight = node?.scrollHeight ?? 0;
    try { const next = await readPersonal(state.turns[0].seq); if (mounted.current) { follow.current = false; setState(previous => previous ? { ...previous, turns: mergePersonalTurns(next.turns, previous.turns), has_more: next.has_more } : next); requestAnimationFrame(() => { if (node) node.scrollTop += node.scrollHeight - oldHeight; }); } }
    catch (reason) { if (mounted.current) setError(reason instanceof Error ? reason.message : "加载失败"); }
    finally { if (mounted.current) setHistoryBusy(false); }
  }
  async function undo(id: string) {
    await api(`/api/v1/personal/changes/${id}/undo`, { method: "POST", body: "{}" });
    if (!mounted.current) return;
    setState(previous => previous ? { ...previous, turns: previous.turns.map(turn => ({ ...turn, changes: turn.changes.map(change => change.id === id ? { ...change, undone: true } : change) })) } : previous);
    onMemoryChanged();
    await refresh();
  }
  function prepare(prompt: string) {
    const latest = readView(key).text;
    if (latest.length < 12000) draft(`${latest}${latest.trim() ? "\n\n" : ""}${t(prompt)}`.slice(0, 12000));
    input.current?.focus({ preventScroll: true });
  }
  return <div className="personal-assistant" onClick={event => { if (event.target instanceof Element && event.target.closest('a[href^="/app/"]') && window.matchMedia("(max-width: 1279px)").matches) onClose(); }}>
    <div className="personal-toolbar"><div className="personal-identity"><span className="personal-identity-mark" aria-hidden="true"><BrandMark /></span><span><strong>Lester</strong><small>{t("个人助理")}</small></span></div><div className="personal-header-actions"><ContentButton type="button" onClick={onOpenMemory} aria-label={t("管理记忆")}><Brain size={16} />{t("记忆")}{state?.memories.length ? <small>{state.memories.length}</small> : null}</ContentButton>
      <ActionButton ref={triggerRef} {...triggerProps} label={settingsLabel} variant="ghost" size="sm" isIconOnly icon={<SlidersHorizontal size={16} />} onClick={toggle} />
      {render(<div className="personal-options">
        <FormField label={t("任务项目")}><NativeSelect aria-label={t("对话项目范围")} value={selectedProject} onChange={event => { setProject(event.target.value); updateView(key, { personalProject: event.target.value }); }} disabled={busy}><option value="">{t("由 Lester 选择")}</option>{projects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</NativeSelect></FormField>
        <FormField label={t("个人助理模型")}><NativeSelect aria-label={t("个人助理模型")} value={selectedModel} disabled={busy || !deployments.length} onChange={event => { setModel(event.target.value); updateView(key, { personalModel: event.target.value }); }}>{deployments.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</NativeSelect></FormField>
      </div>, { placement: "below", alignment: "end", style: { width: "min(260px, calc(100vw - 40px))" } })}
      <ContentButton type="button" aria-label={t("收起个人助理")} title={t("收起个人助理")} onClick={onClose}><Minus size={17} /></ContentButton></div></div>
    {state ? <PersonalInbox snapshot={state.inbox} active={active} /> : null}
    <ChatLayout scrollButton={null} density="balanced" className="personal-scroll" ref={scroll} onScroll={event => { const node = event.currentTarget; follow.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80; }} composer={<>
      {error ? <p className="personal-error" role="alert">{t(error)}<ContentButton type="button" disabled={checking || busy} isLoading={checking} loadingLabel={t("正在加载…")} onClick={() => void check()}>{t("检查状态")}</ContentButton></p> : null}
      {pending && !busy && !error ? <p className="personal-pending" role="status">{t("这条消息的回复状态待确认。")}<ContentButton type="button" disabled={checking} isLoading={checking} loadingLabel={t("正在加载…")} onClick={() => void check()}>{t("检查状态")}</ContentButton></p> : null}
      {!deployments.length ? <p className="personal-setup"><Link href="/app/settings/models?returnTo=%2Fapp">{t("配置第一个模型")}</Link></p> : null}
      <form className="personal-composer" onSubmit={submit}>
        <ChatComposer value={text} onChange={draft} onSubmit={() => input.current?.closest("form")?.requestSubmit()}
          input={<ChatDraftInput editorRef={input} value={text} onChange={draft} maxLength={12000} label={t("个人助理消息")} placeholder={t("聊聊你的想法，或告诉我需要安排什么…")} />}
          footerActions={<SpeechComposer draftKey={key} inputRef={input} onText={draft} active={active} maxLength={12000} className="personal-composer-actions" />}
          sendButton={<DraftSendButton aria-label={t("发送给个人助理")} disabled={!text.trim() || busy || !!pending || !state || !deployments.length} />} />
      </form>
    </>}>
      <div className="personal-transcript" aria-busy={busy}>
        {state?.has_more ? <ContentButton type="button" className="personal-history" disabled={historyBusy} isLoading={historyBusy} loadingLabel={t("正在载入…")} onClick={() => void older()}>{t("查看更早的对话")}</ContentButton> : null}
        {!state && !error ? <p><LoadingStatus label={t("正在载入…")} /></p> : null}
        {state && !state.turns.length ? <div className="personal-welcome"><span className="personal-monogram" aria-hidden="true"><BrandMark /></span><h2>{t("随时接着聊。")}</h2><p>{t("我会记住重要的事，帮你安排接下来的工作。")}</p><div className="personal-suggestions"><ContentButton type="button" disabled={busy || !!pending} onClick={() => prepare("帮我新建一个任务会话，完成：")}>{t("安排新任务")}</ContentButton><ContentButton type="button" disabled={busy || !!pending} onClick={() => prepare("帮我看看哪些会话有新回复，但我还没看。")}>{t("查看未读回复")}</ContentButton></div></div> : null}
        <ChatMessageList align="top" className="personal-message-list" isStreaming={busy}>{state?.turns.map(turn => <div className="personal-turn" id={`personal-${turn.id}`} key={turn.id}>
          <ChatMessage sender="user"><ChatMessageBubble variant="filled" className="personal-user">{turn.content}</ChatMessageBubble></ChatMessage>
          {turn.reply ? <ChatMessage sender="assistant"><ChatMessageBubble variant="ghost"><MessageContent content={turn.reply} /></ChatMessageBubble></ChatMessage> : null}
          {turn.status === "failed" || turn.status === "interrupted" ? <ChatSystemMessage className="personal-turn-notice" role="status">{t("这次回复未完成，未自动重试。你可以重新发送。")}</ChatSystemMessage> : turn.status === "pending" && (turn.id !== pending || busy) ? <ChatSystemMessage className="personal-turn-notice" role="status" icon={<ActivityMark />}>{t("Lester 正在回复…")}</ChatSystemMessage> : null}
          {turn.memory_notice ? <ChatSystemMessage className="personal-turn-notice" role="status">{t(turn.memory_notice)}</ChatSystemMessage> : null}
          {turn.changes.length ? <div className="personal-memory-receipts">{turn.changes.map(change => <MemoryReceipt key={change.id} change={change} onUndo={() => undo(change.id)} onInspect={async () => accept(await api<PersonalTurn>(`/api/v1/personal/messages/${encodeURIComponent(turn.id)}`))} />)}</div> : null}
          {turn.memory_context?.length ? <Collapsible className="personal-memory-context" defaultIsOpen={false} trigger={t("本次参考 {0} 条记忆", [turn.memory_context.length])}><ul>{turn.memory_context.map(memory => <li key={`${memory.id}:${memory.revision}`}><span>{memory.topic}</span><small>{t("版本 {0}", [memory.revision])} · {memory.project_id ? projects.find(project => project.id === memory.project_id)?.name ?? t("项目不可用") : t("个人范围")}</small></li>)}</ul></Collapsible> : null}
          {turn.task ? <TaskCard delegation={turn.task} live={state.tasks.find(task => task.id === turn.task!.conversation_id)} projectName={projects.find(item => item.id === turn.task!.project_id)?.name} onInspect={async () => { const receipt = await api<PersonalTurn>(`/api/v1/personal/messages/${turn.id}`); accept(receipt); await refresh(); if (mounted.current && receipt.task) onDelegated(); }} /> : null}
        </div>)}</ChatMessageList>
        {busy && pending && !state?.turns.some(turn => turn.id === pending) ? <ChatSystemMessage className="personal-working" role="status" icon={<ActivityMark />}>{t("Lester 正在回复…")}</ChatSystemMessage> : null}
        {state?.tasks.length ? <Collapsible className="personal-recent" defaultIsOpen={false} chevronPosition="start" trigger={`${t("最近的工作")} · ${state.tasks.length}`}><ul>{state.tasks.slice(0, 8).map(task => <li key={task.id}><Link href={`/app/c/${task.id}`}><span><strong>{task.title}</strong><small>{task.project_name}</small></span><span>{t(taskStatus(task.status))}<ArrowUpRight size={14} /></span></Link></li>)}</ul></Collapsible> : null}
      </div>
    </ChatLayout>
  </div>;
}

function MemoryReceipt({ change, onUndo, onInspect }: { change: PersonalTurn["changes"][number]; onUndo: () => Promise<void>; onInspect: () => Promise<void> }) {
  const { t } = useI18n(), [busy, setBusy] = useState(false), [error, setError] = useState(""), [uncertain, setUncertain] = useState(false);
  const running = useRef(false);
  return <span className="personal-memory-receipt"><Brain size={13} /><span>{t(change.undone ? "已撤销记忆更新" : change.deleted ? "已忘记：{0}" : "已记住：{0}", [change.topic])}</span>{!change.undone ? <ContentButton type="button" disabled={busy} isLoading={busy} loadingLabel={t("处理中…")} aria-label={t(uncertain ? "检查状态" : "撤销记忆 {0}", [change.topic])} title={t(uncertain ? "检查状态" : "撤销")} onClick={async () => { if (running.current) return; running.current = true; setBusy(true); setError(""); try { if (uncertain) await onInspect(); else await onUndo(); } catch (reason) { if (uncertain || !(reason instanceof ApiError) || reason.status >= 500) { setUncertain(true); setError("操作结果未确认，请检查状态；不会自动重试。"); } else setError(reason instanceof Error ? reason.message : "操作失败"); } finally { running.current = false; setBusy(false); } }}>{uncertain ? t("检查状态") : <Undo2 size={13} />}</ContentButton> : null}{error && !change.undone ? <span role="alert">{t(error)}</span> : null}</span>;
}
function taskStatus(status: string) { return ({ running: "进行中", cancelling: "正在停止", completed: "已完成", awaiting_input: "等待你确认", failed: "执行失败", cancelled: "已停止", idle: "尚未开始" } as Record<string, string>)[status] ?? "状态待确认"; }
function TaskCard({ delegation, live, projectName, onInspect }: { delegation: NonNullable<PersonalTurn["task"]>; live?: PersonalTask; projectName?: string; onInspect: () => Promise<void> }) {
  const { t } = useI18n();
  const [checking, setChecking] = useState(false), [error, setError] = useState("");
  const confirmed = delegation.status === "started" || delegation.status === "queued";
  return <Card className="personal-task-card" padding={3}><span className="personal-task-icon"><ArrowUpRight size={18} /></span><div><strong>{delegation.title}</strong><small>{live?.project_name ?? projectName ?? t("项目不可用")} · {t(live?.status === "awaiting_input" ? "等待你确认" : delegation.status === "queued" ? "已加入会话队列" : delegation.status === "failed" ? "任务未接受" : !confirmed ? "委派结果待确认" : live ? taskStatus(live.status) : "已交给任务会话")}</small>{confirmed && live?.reply && live.status === "completed" ? <Collapsible className="personal-task-reply" defaultIsOpen={false} trigger={t("查看最新回复")}><MessageContent content={live.reply} /></Collapsible> : null}</div>{confirmed ? <Link href={`/app/c/${delegation.conversation_id}`} aria-label={t("打开任务 {0}", [delegation.title])}>{t("查看任务")}<ArrowUpRight size={14} /></Link> : delegation.status !== "failed" ? <ContentButton type="button" className="personal-task-inspect" disabled={checking} isLoading={checking} loadingLabel={t("正在加载…")} onClick={async () => { if (checking) return; setChecking(true); setError(""); try { await onInspect(); } catch (reason) { setError(reason instanceof Error ? reason.message : "任务进展同步失败，请检查状态"); } finally { setChecking(false); } }}>{t("检查状态")}</ContentButton> : null}{error ? <p role="alert">{t(error)}</p> : null}</Card>;
}
