"use client";
import { ContentButton } from "@/components/action-button";
import { useT } from "@/components/i18n";
import { Button } from "@astryxdesign/core/Button";
import { Toast } from "@astryxdesign/core/Toast";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { ChatSystemMessage } from "@astryxdesign/core/Chat";
import { ActivityMark } from "./activity-mark";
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
    const label = status === "cancelling" ? t("正在停止") : t("正在工作");
    return status === "running"
      ? <ActivityMark className="conversation-run-mark running" size={20} label={label} />
      : <span className="conversation-run-mark cancelling" role="img" aria-label={label} title={label} />;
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
    <ChatSystemMessage className="agent-activity-indicator" icon={<ActivityMark />}>
      <span role="status">{label}</span>{" · "}<span aria-label={t("{0} 任务耗时", [agent])}>{elapsed}</span>
    </ChatSystemMessage>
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
