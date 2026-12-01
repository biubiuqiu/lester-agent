"use client";
import { ContentButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";
import { Button } from "@astryxdesign/core/Button";
import { Toast } from "@astryxdesign/core/Toast";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Card } from "@astryxdesign/core/Card";
import { ChatSystemMessage } from "@astryxdesign/core/Chat";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { AlertCircle, ArrowRight, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ConversationRunStatus } from "@/lib/api";
import { activityLabel } from "@/lib/activity-label";
import { RunEvent } from "./tool-timeline";

export type UnreadRunResult = {
  runId: string;
  kind: "completed" | "failed";
};

export type RunNotice = UnreadRunResult & {
  conversationId: string;
  title: string;
};

type ActivityState = "sending" | "running" | "stopping";

export function ConversationRunMark({ status, unread }: { status: ConversationRunStatus; unread?: UnreadRunResult }) {
  const t = useT();

  if (status === "running" || status === "cancelling") {
    return <span className={`conversation-run-mark ${status}`} title={status === "cancelling" ? t("正在停止") : t("正在工作")}><Spinner size="sm" shade="subtle" aria-hidden /></span>;
  }
  if (unread) {
    const label = unread.kind === "failed" ? t("有一个后台任务需要查看") : t("有一个后台任务已完成");
    return <span role="status" aria-label={label}><StatusDot variant={unread.kind === "failed" ? "error" : "success"} label={label} /></span>;
  }
  return null;
}

export function RunNoticeToast({ notice, onOpen, onDismiss }: { notice: RunNotice; onOpen: () => void; onDismiss: () => void }) {
  const t = useT();

  const failed = notice.kind === "failed";
  return <aside className="run-notice" role={failed ? "alert" : "status"}>
    <Toast type={failed ? "error" : "info"} isAutoHide autoHideDuration={7000} onDismiss={onDismiss}
      body={<ContentButton type="button" className="run-notice-copy" onClick={onOpen}>
        {t(failed ? "后台任务需要查看" : "后台任务已完成")} · {notice.title}
      </ContentButton>}
      endContent={<Button type="button" label={t("打开")} size="sm" variant="ghost" onClick={onOpen} />} />
  </aside>;
}

export function AgentActivityIndicator({ agent, state, runId, events }: { agent: string; state: ActivityState; runId?: string; events: RunEvent[] }) {
  const t = useT();

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const runEvents = useMemo(() => events.filter((event) => runId ? event.run_id === runId : false), [events, runId]);
  const started = runEvents.find((event) => event.type === "RUN_STARTED") ?? runEvents[0];
  const startedAt = started ? Date.parse(started.created_at) : now;
  const elapsed = formatElapsed(Number.isFinite(startedAt) ? Math.max(0, now - startedAt) : 0);
  const latest = runEvents.findLast((event) => activityEventTypes.has(event.type));
  const label = useMemo(() => activityLabel(state, latest, t), [state, latest, t]);

  return (
    <ChatSystemMessage className="agent-activity-indicator" icon={<Spinner size="sm" shade="subtle" aria-hidden />}>
      <span role="status">{label}</span>{" · "}<span aria-label={t("{0} 任务耗时", [agent])}>{elapsed}</span>
    </ChatSystemMessage>
  );
}

export function RunFailureRecovery({ reason, lastPrompt, onPrepare, stopped }: { reason: string; lastPrompt?: string; onPrepare: (content: string) => void; stopped?: boolean }) {
  const t = useT();

  const retryPrompt = lastPrompt?.trim();
  const continuePrompt = t("请检查当前会话目录里已经产生的结果，从上次中断处继续；不要重复已经成功完成的步骤。");
  return (
    <Card variant="muted" className="run-recovery" role="region" aria-label={t("任务恢复选项")}>
      <Text type="supporting" weight="semibold"><span className="tool-activity-label"><AlertCircle size={15} aria-hidden />{t(stopped ? "已停止" : "这次任务没有完成")}</span></Text>
      <Text type="supporting"><T>{"先检查现有结果，再决定是否继续；重试可能重复已执行的操作。"}</T></Text>
      <Collapsible defaultIsOpen={false} trigger={t("查看原因")}>
        <CodeBlock code={reason} title={t("错误详情")} size="sm" width="100%" hasLanguageLabel={false} hasLineNumbers={false} maxHeight={180} />
      </Collapsible>
      <div className="run-recovery-actions">
        {retryPrompt ? <ContentButton type="button" onClick={() => onPrepare(retryPrompt)} title={t("填入输入框，确认后再发送")}><RotateCcw /><T>{"重试原任务"}</T></ContentButton> : null}
        <ContentButton type="button" onClick={() => onPrepare(continuePrompt)} title={t("填入输入框，确认后再发送")}><T>{"从当前结果继续"}</T><ArrowRight /></ContentButton>
      </div>
    </Card>
  );
}

const activityEventTypes = new Set([
  "INTERACTION_REQUESTED", "PERMISSION_REQUESTED", "PERMISSION_RESPONDED",
  "PERMISSION_REVIEW_STARTED", "PERMISSION_REVIEW_COMPLETED", "PERMISSION_MODE_CHANGED",
  "CONTEXT_COMPACTING", "CONTEXT_COMPACTED", "CONTEXT_COMPACTION_FAILED",
  "RUN_STARTED",
  "MODEL_STARTED",
  "MODEL_DELTA",
  "MODEL_TEXT",
  "TOOL_STARTED",
  "TOOL_COMPLETED",
  "TOOL_FAILED",
  "COMMAND_STARTED",
  "FILE_UPDATED",
]);

function formatElapsed(milliseconds: number) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0 ? `${minutes}:${String(seconds).padStart(2, "0")}` : `${seconds}s`;
}
