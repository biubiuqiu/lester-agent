"use client";
import { useState } from "react";
import { T, useT } from "@/components/i18n";
import { ProductGlyph, type ProductGlyphKind } from "./product-glyph";
import { ChevronRight, CircleX, Clock, Square } from "@/components/action-icons";
import { Badge } from "@astryxdesign/core/Badge";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { ActivityMark } from "@/components/activity-mark";
import { Text } from "@astryxdesign/core/Text";
import { ChatMessage, ChatMessageBubble, ChatSystemMessage, ChatToolCalls, type ChatToolCallItem } from "@astryxdesign/core/Chat";
import { MessageContent } from "./message-content";
import { activityLabel as runActivityLabel, pendingProgress } from "@/lib/activity-label";
import { fileKind } from "@/lib/file-kind";
import { commandOutcome, commandResult } from "@/lib/command-outcome";

export type RunEvent = {
  id: number;
  run_id: string;
  conversation_id?: string;
  type: string;
  payload: Record<string, unknown>;
  created_at: string;
};

const toolKinds: Partial<Record<string, ProductGlyphKind>> = {
  bash: "terminal", computer_exec: "terminal", task_output: "terminal", stop_task: "terminal",
  list_files: "folder", computer_list_files: "folder", read: "document", write: "document",
  edit: "document", computer_read_file: "document", computer_write_file: "document",
  load_skill: "skill", save_agent: "agent", read_conversation: "conversation",
  read_tool_result: "context", register_deliverable: "document", deploy_html: "web",
  ask_user_question: "conversation", enter_plan_mode: "strategy", propose_plan: "review",
  list_schedules: "automation", propose_schedule: "automation",
  list_app_connections: "connections", read_app: "connections",
  list_github_repositories: "project", github_checkout: "code",
  github_prepare_publish: "review", github_publish: "publish",
};

function toolGlyph(tool: string, args: Record<string, unknown> | null) {
  const kind = Object.hasOwn(toolKinds, tool) && toolKinds[tool];
  if (!kind) return undefined;
  const path = args?.entry_path ?? args?.file_path ?? args?.path;
  return <ProductGlyph kind={kind === "document" && typeof path === "string" ? fileKind(path) : kind} size={16} />;
}

type ToolActivity = {
  id: number;
  tool: string;
  status: "running" | "completed" | "failed" | "cancelled" | "unknown";
  events: RunEvent[];
};

type NarrativeItem =
  | { kind: "text"; event: RunEvent }
  | { kind: "tool"; activity: ToolActivity }
  | { kind: "failure"; event: RunEvent }
  | { kind: "context"; event: RunEvent; id: number }
  | { kind: "cancellation"; event: RunEvent };

export function RunNarrative({ events, hideFinalText = false, detailed = false, presentation = "full" }: { events: RunEvent[]; hideFinalText?: boolean; detailed?: boolean; presentation?: "full" | "focus" | "history" }) {
  const t = useT();

  const status = runStatus(events);
  let items = narrativeItems(events);
  if (status === "completed" && hideFinalText) {
    const lastText = items.findLastIndex((item) => item.kind === "text");
    if (lastText >= 0) items = items.filter((_, index) => index !== lastText);
  }
  // Keep the active reply inline until its durable message arrives.
  const tail = items.at(-1), latestModel = events.findLast(event => event.type === "MODEL_STARTED");
  const liveText = tail?.kind === "text" && (!latestModel || tail.event.id > latestModel.id)
    && (status === "running" || status === "completed" && !hideFinalText) ? tail : undefined;
  const staysInline = (item: NarrativeItem) => item === liveText || item.kind === "failure" || item.kind === "cancellation";
  const terminal = events.findLast(event => ["RUN_COMPLETED", "RUN_CANCELLED", "RUN_FAILED"].includes(event.type));
  const seconds = terminal ? Math.max(0, Math.round((Date.parse(terminal.created_at) - Date.parse(events[0].created_at)) / 1000)) : 0;
  const duration = Number.isFinite(seconds) && seconds >= 60
    ? t("思考了 {0} 分 {1} 秒", [Math.floor(seconds / 60), seconds % 60].map(String))
    : Number.isFinite(seconds) && seconds > 0 ? t("思考了 {0} 秒", [String(seconds)]) : t("工具执行过程");
  const steps = presentation === "focus" ? items.filter(item => !staysInline(item) && (item.kind === "tool" || item.kind === "text")) : [];
  const progress = steps.length ? <ToolProgress key={terminal ? "finished" : "active"}
    steps={steps} duration={terminal ? duration : undefined} writing={Boolean(liveText)}
    pending={terminal || liveText ? undefined : pendingProgress(events)} /> : null;
  if (presentation === "focus") items = items.filter(staysInline);
  if (presentation === "history") items = items.filter(item => !staysInline(item));
  if (items.length === 0 && !progress) return null;

  const rows = [];
  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    if (item.kind === "text") {
      // Flush the last chunk on model completion, even before the run's
      // durable message arrives. A later model turn has its own text key.
      const streaming = item === liveText && status === "running"
        && !events.some(event => event.id > item.event.id && event.type === "MODEL_COMPLETED");
      // Keep the copy/timestamp row's exact geometry through the handoff.
      // Never expose a copy action for an incomplete reply.
      const footer = presentation === "focus" && item === liveText
        ? <div className="reply-footer-space" aria-hidden /> : undefined;
      rows.push(
        <ChatMessage sender="assistant" className="assistant-progress" data-streaming={streaming || undefined} key={`text-${item.event.id}`}>
          <ChatMessageBubble width="100%" variant="ghost" metadata={footer}>
            <MessageContent fullWidth charts isStreaming={streaming} content={String(item.event.payload.text ?? "")} quoteSource={t("引用回答")} />
          </ChatMessageBubble>
        </ChatMessage>,
      );
    } else if (item.kind === "failure") {
      rows.push(<RunFailureMark reason={item.event.payload.error} key={`failure-${item.event.id}`} />);
    } else if (item.kind === "cancellation") {
      rows.push(<RunCancellation key={`cancellation-${item.event.id}`} />);
    } else if (item.kind === "context") {
      rows.push(<ContextActivity event={item.event} running={status === "running"} key={`context-${item.id}`} />);
    } else if (item.activity.status === "unknown" || item.activity.status === "cancelled") {
      rows.push(<UnsettledToolCall activity={item.activity} key={`tool-${item.activity.id}`} />);
    } else {
      const activity = item.activity;
      const calls = [toolCall(activity, t)];
      // Let the library render a compact batch of consecutive completed calls.
      // Keep running and failed calls individually reachable in the timeline.
      if (!detailed && activity.status === "completed") {
        for (let next = items[index + 1]; next?.kind === "tool" && next.activity.status === "completed"; next = items[index + 1]) {
          calls.push(toolCall(next.activity, t));
          index++;
        }
      }
      rows.push(<ChatToolCalls className={`tool-activity ${activity.status}`} key={`tool-${activity.id}`}
        calls={calls} label={t("工具操作 · {0}", [calls.length])} defaultIsExpanded={detailed} />);
    }
  }
  return <section className="run-narrative" aria-label={t("工具执行过程")}>{progress}{rows}</section>;
}

// Only show reviewed messages. Raw tool errors may contain output, and
// the source locale does not load a translations dictionary.
const toolErrorMessages = new Set([
  "GitHub 代码任务参数无效，请检查仓库、分支和文件路径",
  "GitHub 工作目录不可用，请重新选择仓库并创建工作目录",
  "GitHub 仓库或授权已变化，请重新拉取并准备发布",
  "仓库或改动超过代码任务范围，请缩小文件或仓库范围",
  "此代码任务暂不支持符号链接、子模块或修改可执行文件模式",
  "发布预览已失效或不属于本次任务，请重新准备发布",
  "GitHub 操作结果尚未确认，请检查原发布记录，不要重复推送",
  "代码工作目录处理失败，请检查沙箱中的 Git 与 Lester 工具箱",
  "GitHub 代码任务服务暂不可用",
  "GitHub 代码工具需要正在运行的任务",
  "GitHub 代码任务环境不完整",
  "GitHub 代码任务需要 Computer 原生文件传输",
  "GitHub 发布校验暂不可用",
]);

// Leave the disclosure mounted while text arrives. Only build potentially
// large command inputs and intermediate Markdown when the reader opens it.
function ToolProgress({ steps: history, duration, writing, pending }: {
  steps: NarrativeItem[]; duration?: string; writing: boolean; pending?: ReturnType<typeof pendingProgress>;
}) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const last = history.findLast(item => item.kind === "tool")?.activity;
  const description = last?.events.find(event => event.type === "COMMAND_STARTED")?.payload.description
    ?? commandResult(last?.events[0].payload.arguments)?.description;
  const generating = pending?.type === "MODEL_STARTED";
  const waiting = pending && !generating ? runActivityLabel("running", pending, t) : undefined;
  const active = !duration && !writing && !waiting && (generating || last?.status === "running");
  const toolDescription = typeof description === "string" ? description.trim() : "";
  const headline = duration ?? (generating ? t("正在生成回复")
    : toolDescription || waiting || (last ? activityLabel(last, t) : t("工具执行过程")));
  const steps = [];
  for (const item of expanded ? history : []) {
    if (item.kind === "text") {
      steps.push(<div className="tool-progress-message" key={`message-${item.event.id}`}><MessageContent charts content={String(item.event.payload.text ?? "")} /></div>);
    }
    if (item.kind !== "tool") continue;
    const { activity } = item;
    const input = activity.events[0].payload.arguments;
    const args = commandResult(input);
    const command = activity.events.find(event => event.type === "COMMAND_STARTED");
    const description = command?.payload.description ?? args?.description;
    const inputDetail = <CodeBlock code={args ? JSON.stringify(args, null, 2) : String(input ?? "{}")} title={t("调用输入")} language="json" width="100%" maxHeight={280} size="sm" />;
    if (activity.status === "unknown" || activity.status === "cancelled" || (activity.status === "running" && duration)) {
      const unresolved = activity.status === "running" ? { ...activity, status: "unknown" as const } : activity;
      steps.push(<UnsettledToolCall key={activity.id} activity={unresolved} inputDetail={inputDetail} />);
      continue;
    }
    const reason = activity.events.find(event => event.type === "TOOL_FAILED")?.payload.error;
    const knownError = typeof reason === "string" && toolErrorMessages.has(reason) ? t(reason) : undefined;
    const status = waiting && activity === last && activity.status === "running" ? "pending" : activity.status;
    const call: ChatToolCallItem = {
      key: String(activity.id),
      name: activity.tool === "register_deliverable" ? t("整理交付文件") : activity.tool,
      stats: toolGlyph(activity.tool, args),
      target: activity.tool === "register_deliverable" && typeof args?.entry_path === "string"
        ? args.entry_path : typeof description === "string" && description.trim() ? description.trim() : undefined,
      status: status === "failed" ? "error" : status === "completed" ? "complete" : status,
      resultDetail: <>{knownError && <p className="tool-call-error">{knownError}</p>}{inputDetail}</>,
    };
    steps.push(<ChatToolCalls className={`tool-activity ${status}`} key={activity.id} calls={[call]} />);
  }
  return <details className="tool-progress-note" onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary data-active={active || undefined} aria-description={toolDescription ? waiting : undefined} title={waiting}>
      <span>{headline}</span>
      {waiting && <Clock size={14} />}
      {active && <ActivityMark size={14} />}
      <ChevronRight size={14} className="tool-progress-chevron" aria-hidden />
    </summary>
    {expanded && <div className="tool-progress-list">{steps}</div>}
  </details>;
}

function ContextActivity({ event, running }: { event: RunEvent; running: boolean }) {
  const t = useT();
  const compacting = event.type === "CONTEXT_COMPACTING";
  const label = event.type === "CONTEXT_COMPACTED" ? t("历史已整理，继续任务") : compacting && running ? t("正在整理历史上下文") : compacting ? t("上下文整理已中断") : t("保留原上下文，继续检查");
  return <Collapsible className="tool-activity" defaultIsOpen={false} trigger={<span className="tool-activity-label">{compacting && running ? <ActivityMark size={15} /> : <ProductGlyph kind="document" size={15} />}{label}</span>}>
    <div className="tool-call-details">
      <Text type="supporting">{t("完整聊天记录仍然保留；最新指令和未确认结果不会由摘要替代。")}</Text>
      {event.type === "CONTEXT_COMPACTED" && typeof event.payload.estimated_before === "number" && typeof event.payload.estimated_after === "number" ? <Text type="supporting">{t("请求输入估算：{0} → {1} token；不是 Provider 精确计数。", [String(event.payload.estimated_before), String(event.payload.estimated_after)])}</Text> : null}
      {event.type === "CONTEXT_COMPACTION_FAILED" ? <Text type="supporting">{t("本轮已停止自动整理。旧检查点保持不变，超出预算时任务会明确停止。")}</Text> : null}
    </div>
  </Collapsible>;
}

function ToolDetails({ details }: { details: ReturnType<typeof activityDetails> }) {
  return <div className="tool-call-details">
    {details.map(({ kind, title, value }, index) => kind === "note"
      ? <Text key={index} type="supporting" color="secondary">{value}</Text>
      : <CodeBlock key={index} code={value} title={title} hasLanguageLabel={false} hasLineNumbers={false}
          language={kind === "command" ? "bash" : kind === "json" ? "json" : "plaintext"} width="100%" maxHeight={280} size="sm" />)}
  </div>;
}

function ToolCallDetails({ activity }: { activity: ToolActivity }) {
  const t = useT();
  return <ToolDetails details={activityDetails(activity, t)} />;
}

function toolCall(activity: ToolActivity, t: ReturnType<typeof useT>): ChatToolCallItem {
  const started = activity.events[0];
  const input = formatArguments(activity.tool, started?.payload.arguments, t);
  const failed = activity.events.find(event => event.type === "TOOL_FAILED" || event.type === "RUN_FAILED");
  const error = typeof failed?.payload.error === "string" ? t(failed.payload.error) : undefined;
  return {
    key: String(activity.id),
    name: activityLabel(activity, t),
    stats: toolGlyph(activity.tool, commandResult(started?.payload.arguments)),
    target: input ? input.split("\n", 1)[0] : undefined,
    errorMessage: error?.slice(0, 240),
    status: activity.status === "failed" ? "error" : activity.status === "completed" ? "complete" : "running",
    resultDetail: input || activity.events.length > 1 ? <ToolCallDetails activity={activity} /> : undefined,
  };
}

function UnsettledToolCall({ activity, inputDetail }: { activity: ToolActivity; inputDetail?: React.ReactElement }) {
  const t = useT();
  const details = inputDetail ? [] : activityDetails(activity, t);
  const label = activityLabel(activity, t);
  const badge = <Badge label={t(activity.status === "cancelled" ? "已停止" : "待确认")} variant={activity.status === "cancelled" ? "neutral" : "warning"} />;
  const className = `tool-activity ${activity.status}`;
  if (!inputDetail && !details.length) return <ChatSystemMessage className={className}>{label} {badge}</ChatSystemMessage>;
  return <Collapsible className={className} trigger={<span className="tool-activity-label">{label} {badge}</span>} defaultIsOpen={false}>
    {inputDetail ?? <ToolDetails details={details} />}
  </Collapsible>;
}

export function RunFailureMark({ reason }: { reason?: unknown }) {
  const t = useT();
  const error = typeof reason === "string" ? reason : "";
  const httpStatus = error.match(/\bHTTP [45]\d{2}\b/)?.[0];
  return <small className="run-failure-mark" role="status" title={error ? t(error) : undefined}>
    <CircleX size={13} aria-hidden />{t("运行失败")}{httpStatus && ` · ${httpStatus}`}
  </small>;
}

function RunCancellation() {
  return <ChatSystemMessage className="run-status-line cancelled" icon={<Square />}><T>{"已停止生成"}</T></ChatSystemMessage>;
}

function narrativeItems(events: RunEvent[]): NarrativeItem[] {
  const items: NarrativeItem[] = [];
  let current: ToolActivity | null = null;
  let textBoundary = true;
  for (const event of events) {
    if (event.type === "MODEL_STARTED") { textBoundary = true; continue; }
    if (event.type.startsWith("CONTEXT_COMPACT")) {
      if (current) { items.push({ kind: "tool", activity: current }); current = null; }
      const previous = items.at(-1);
      if (previous?.kind === "context") previous.event = event;
      else items.push({ kind: "context", event, id: event.id });
      continue;
    }
    if (event.type === "MODEL_TEXT" || event.type === "MODEL_DELTA") {
      if (current) {
        items.push({ kind: "tool", activity: current });
        current = null;
      }
      const text = event.type === "MODEL_DELTA" ? String(event.payload.delta ?? "") : String(event.payload.text ?? "");
      if (!text) continue;
      const previous = items.at(-1);
      if (!textBoundary && previous?.kind === "text" && previous.event.run_id === event.run_id) {
        previous.event = { ...previous.event, type: "MODEL_TEXT", payload: { text: String(previous.event.payload.text ?? "") + text } };
      } else {
        items.push({ kind: "text", event: { ...event, type: "MODEL_TEXT", payload: { text } } });
      }
      textBoundary = false;
      continue;
    }
    if (event.type === "TOOL_STARTED") {
      if (current) items.push({ kind: "tool", activity: current });
      current = { id: event.id, tool: String(event.payload.tool ?? "tool"), status: "running", events: [event] };
      continue;
    }
    if (current && isToolDetail(event.type) && matchesToolCall(current.events[0], event)) {
      current.events.push(event);
      if (event.type === "COMMAND_COMPLETED") {
        const outcome = commandOutcome(event.payload);
        if (outcome && outcome !== "background") current.status = outcome;
      }
      if (event.type === "TOOL_COMPLETED") {
        const outcome = commandOutcome(event.payload.result);
        current.status = outcome && outcome !== "background" ? outcome : current.status === "running" ? "completed" : current.status;
      }
      if (event.type === "TOOL_FAILED") {
        const outcome = commandOutcome(event.payload.result);
        if (outcome === "unknown" || outcome === "cancelled") current.status = outcome;
        else if (current.status !== "unknown" && current.status !== "cancelled") current.status = "failed";
      }
      if (event.type === "TOOL_COMPLETED" || event.type === "TOOL_FAILED") {
        items.push({ kind: "tool", activity: current });
        current = null;
      }
      continue;
    }
    if (event.type === "RUN_FAILED") {
      if (current) {
        current.status = "failed";
        current.events.push(event);
        items.push({ kind: "tool", activity: current });
        current = null;
      }
      items.push({ kind: "failure", event });
    }
    if (event.type === "RUN_CANCELLED") {
      if (current) {
        current.status = "cancelled";
        current.events.push(event);
        items.push({ kind: "tool", activity: current });
        current = null;
      }
      items.push({ kind: "cancellation", event });
    }
  }
  if (current) items.push({ kind: "tool", activity: current });
  const completed = events.findLast(event => event.type === "RUN_COMPLETED");
  const terminal = events.findLast(event => event.type === "RUN_CANCELLED" || event.type === "RUN_FAILED") ?? completed;
  if (terminal) for (const item of items) if (item.kind === "tool" && item.activity.status === "running" && item.activity.id < terminal.id) item.activity.status = "unknown";
  return items;
}

function isToolDetail(type: string) {
  return type.startsWith("COMMAND_") || type === "BACKGROUND_STARTED" || type === "FILE_UPDATED" || type === "TOOL_COMPLETED" || type === "TOOL_FAILED";
}

function matchesToolCall(started: RunEvent, event: RunEvent) {
  const callId = started.payload.tool_call_id;
  const detailId = event.payload.tool_call_id;
  return typeof callId !== "string" || typeof detailId !== "string" || callId === detailId;
}

function runStatus(events: RunEvent[]) {
  if (events.some((event) => event.type === "RUN_FAILED")) return "failed";
  if (events.some((event) => event.type === "RUN_CANCELLED")) return "cancelled";
  if (events.some((event) => event.type === "RUN_COMPLETED")) return "completed";
  return "running";
}

function activityLabel(activity: ToolActivity, t: ReturnType<typeof useT>) {
  if (activity.status === "unknown") return t(activity.tool === "bash" || activity.tool === "computer_exec" ? "命令状态尚未确认" : "操作结果尚未确认");
  if (activity.tool === "bash" || activity.tool === "computer_exec") {
    if (activity.events.some(event => event.type === "BACKGROUND_STARTED")) return t("已启动后台命令");
    const ended = activity.events.findLast(event => event.type === "COMMAND_COMPLETED");
    if (ended?.payload.status === "timed_out") return t("命令执行超时");
    if (ended && ended.payload.exit_code_known !== false && typeof ended.payload.exit_code === "number") return t("命令结束 · 退出码 {0}", [String(ended.payload.exit_code)]);
  }
  if (activity.tool === "register_deliverable" && activity.status === "running") return t("正在整理交付文件");
  const verb = activity.status === "running" ? "正在：{0}" : activity.status === "failed" ? "未能：{0}" : activity.status === "cancelled" ? "已停止：{0}" : "已完成：{0}";
  let action = ({
    register_deliverable: "整理交付文件",
    list_app_connections: "查看应用连接",
    list_files: "查看文件",
    list_github_repositories: "查看 GitHub 仓库",
    github_checkout: "拉取 GitHub 仓库",
    github_prepare_publish: "准备 GitHub 发布",
    github_publish: "推送 GitHub",
    enter_plan_mode: "进入规划",
    propose_plan: "提交计划",
    ask_user_question: "澄清需求",
    bash: "运行命令",
    read: "读取文件",
    write: "写入文件",
    edit: "编辑文件",
    read_conversation: "读取引用会话",
    load_skill: "加载 Skill",
    task_output: "查看日志",
    stop_task: "停止命令",
    computer_exec: "运行命令",
    computer_list_files: "查看文件",
    computer_read_file: "读取文件",
    computer_write_file: "编辑文件",
  } as Record<string, string>)[activity.tool];
  if (activity.tool === "read_app") {
    const started = activity.events.find(event => event.type === "TOOL_STARTED");
    const args = commandResult(started?.payload.arguments);
    action = args?.action === "search" ? "搜索应用" : "读取应用";
  }
  return t(verb, [action ? t(action) : activity.tool]);
}

function activityDetails(activity: ToolActivity, t: ReturnType<typeof useT>) {
  const details: Array<{ kind: "input" | "command" | "output" | "json" | "error" | "note"; value: string; title?: string }> = [];
  const started = activity.events.find(event => event.type === "TOOL_STARTED");
  const command = activity.events.find(event => event.type === "COMMAND_STARTED");
  const outputs = activity.events.filter(event => event.type === "COMMAND_OUTPUT");
  const ended = activity.events.findLast(event => event.type === "COMMAND_COMPLETED");
  const finished = activity.events.findLast(event => event.type === "TOOL_COMPLETED" || event.type === "TOOL_FAILED");
  const result = commandResult(finished?.payload.result);
  const background = activity.events.find(event => event.type === "BACKGROUND_STARTED");
  const file = activity.events.find(event => event.type === "FILE_UPDATED");
  const failed = activity.events.find(event => event.type === "TOOL_FAILED" || event.type === "RUN_FAILED");
  const input = formatArguments(activity.tool, started?.payload.arguments, t);
  const isCommand = activity.tool === "bash" || activity.tool === "computer_exec";
  const commandLine = typeof command?.payload.command === "string" ? command.payload.command : input;
  if (commandLine) details.push({ kind: isCommand ? "command" : "input", title: t("调用输入"), value: commandLine });
  const updatedPath = typeof file?.payload.path === "string" ? file.payload.path : "";
  if (updatedPath && !input.startsWith(updatedPath)) details.push({ kind: "note", value: updatedPath });
  if (file?.payload.replacements) details.push({ kind: "note", value: t("已替换 {0} 处", [String(file.payload.replacements)]) });
  if (background?.payload.log_path) details.push({ kind: "note", value: t("后台日志：{0}", [String(background.payload.log_path)]) });
  if (ended?.payload.shell && ended.payload.shell !== "unknown") details.push({ kind: "note", value: t("执行 Shell：{0}", [String(ended.payload.shell)]) });
  if (ended && ended.payload.exit_code_known !== false && typeof ended.payload.exit_code === "number") details.push({ kind: "note", value: t("命令结束 · 退出码 {0}", [String(ended.payload.exit_code)]) });
  const output = (outputs.length
    ? outputs.flatMap(event => [event.payload.stdout, event.payload.stderr])
    : [result?.stdout, result?.stderr])
    .filter((value): value is string => typeof value === "string" && value.length > 0).join("\n");
  if (output) details.push({ kind: "output", title: t("调用输出"), value: output });
  if (!isCommand && finished?.payload.result != null) {
    const value = result ? JSON.stringify(result, null, 2) : String(finished.payload.result);
    const previewLimit = 32_000;
    if (value) details.push({ kind: result ? "json" : "output", title: t("调用输出"), value: value.slice(0, previewLimit) });
    if (value.length > previewLimit) details.push({ kind: "note", value: t("仅返回了部分资料。") });
  }
  if (result?.stdout_truncated || result?.stderr_truncated || result?.preview_truncated || result?.truncated) details.push({ kind: "note", value: t(activity.tool === "read_app" ? "仅返回了部分资料。" : "命令输出已截断。") });
  const error = failed?.payload.error ?? (activity.status === "failed" ? result?.error : undefined);
  if (typeof error === "string" && error) details.push({ kind: "error", title: t("错误详情"), value: t(error) });
  return details;
}

function formatArguments(tool: string, value: unknown, t: ReturnType<typeof useT>) {
  const parsed = commandResult(value);
  if (!parsed) return typeof value === "string" ? value : "";
  if (!Object.keys(parsed).length) return "";
  if (tool === "bash" || tool === "computer_exec") return String(parsed.command ?? "");
  if (tool === "register_deliverable") return String(parsed.entry_path ?? "");
  if (tool === "github_publish") return [parsed.repository, parsed.branch, parsed.summary].filter(value => typeof value === "string" && value).join(" · ");
  if (tool === "github_checkout") return [parsed.repository, parsed.ref, parsed.directory].filter(value => typeof value === "string" && value).join(" · ");
  const filePath = String(parsed.file_path ?? parsed.path ?? "");
  if (tool === "edit") return `${filePath}${t(parsed.replace_all ? " · 替换全部匹配" : " · 精确替换")}`;
  if (tool === "load_skill") return String(parsed.name ?? "");
  if (tool === "write" || tool === "read" || tool.startsWith("computer_")) return filePath;
  return Object.values(parsed).map((item) => typeof item === "string" ? item : JSON.stringify(item)).join(" · ");
}
