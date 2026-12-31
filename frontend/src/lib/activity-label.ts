type ActivityEvent = { type: string; payload: Record<string, unknown> };
const toolLabels: Record<string, string> = { bash: "正在运行命令", read: "正在读取", write: "正在写入", edit: "正在修改", load_skill: "正在加载 Skill" };
export function activityLabel(state: "sending" | "running" | "stopping", latest?: ActivityEvent, t: (source: string) => string = source => source) {
  if (state === "sending") return t("正在准备任务");
  if (state === "stopping") return t("正在停止当前任务");
  if (!latest) return t("等待任务进展");
  if (latest.type === "PERMISSION_REQUESTED") return t("需要你的确认");
  if (latest.type === "PERMISSION_REVIEW_STARTED") return t("AI 正在审批命令");
  if (latest.type === "PERMISSION_REVIEW_COMPLETED") return t(latest.payload.decision === "allow" ? "AI 已允许，继续执行" : latest.payload.decision === "deny" ? "AI 已拒绝这次操作" : "需要你的确认");
  if (latest.type === "PERMISSION_MODE_CHANGED") return t("任务权限已更新");
  if (latest.type === "PERMISSION_RESPONDED") return t(latest.payload.status === "approved" ? "正在使用工具" : "工具执行失败，等待下一步");
  if (latest.type === "INTERACTION_REQUESTED") return t(latest.payload.kind === "plan" ? "计划等待批准" : latest.payload.kind === "automation" ? "定时任务等待确认" : "等待你的回答");
  if (latest.type === "CONTEXT_COMPACTING") return t("正在整理历史上下文");
  if (latest.type === "CONTEXT_COMPACTED") return t("历史已整理，继续任务");
  if (latest.type === "CONTEXT_COMPACTION_FAILED") return t("保留原上下文，继续检查");
  if (latest.type === "TOOL_STARTED") {
    const tool = String(latest.payload.tool ?? "");
    let args: Record<string, unknown> = {};
    try { args = typeof latest.payload.arguments === "string" ? JSON.parse(latest.payload.arguments) : latest.payload.arguments ?? {}; } catch { /* Never interpret partial JSON as executable tool input. */ }
    const raw = args && (args.file_path ?? args.path);
    const path = typeof raw === "string" ? raw.replaceAll("\\", "/").split("/").at(-1)?.slice(0, 100) : "";
    const label = t(toolLabels[tool] ?? "正在使用工具");
    return ["read", "write", "edit"].includes(tool) ? `${label} ${path || t("文件")}` : label;
  }
  if (latest.type === "TOOL_COMPLETED") return t("工具已完成，等待下一步");
  if (latest.type === "TOOL_FAILED") return t("工具执行失败，等待下一步");
  if (latest.type === "COMMAND_STARTED") return t("正在运行命令");
  if (latest.type === "FILE_UPDATED") return t("文件已更新，等待下一步");
  if (latest.type === "MODEL_STARTED" || latest.type === "MODEL_DELTA" || latest.type === "MODEL_TEXT") return t("正在生成回复");
  return t("任务已开始");
}

const progressBoundaries = new Set([
  "RUN_STARTED", "RUN_INPUT_APPLIED", "RUN_COMPLETED", "RUN_FAILED", "RUN_CANCELLED",
  "MODEL_COMPLETED", "TOOL_STARTED", "TOOL_COMPLETED", "TOOL_FAILED", "COMMAND_STARTED",
]);

// The timeline supplies one ordered run segment. Only a new model request or
// a real user decision can replace the tool's own progress in its disclosure.
export function pendingProgress(events: readonly ActivityEvent[]) {
  let pending: ActivityEvent | undefined;
  for (const event of events) {
    const { type, payload } = event;
    if (type === "MODEL_STARTED" || type === "PERMISSION_REQUESTED" || type === "INTERACTION_REQUESTED") {
      pending = event;
    } else if (pending && (
      progressBoundaries.has(type) ||
      type === "MODEL_DELTA" && payload.delta ||
      type === "MODEL_TEXT" && payload.text ||
      type === "PERMISSION_RESPONDED" && pending.type === "PERMISSION_REQUESTED" && pending.payload.permission_id === payload.permission_id ||
      type === "INTERACTION_RESPONDED" && pending.type === "INTERACTION_REQUESTED" && pending.payload.interaction_id === payload.interaction_id
    )) pending = undefined;
  }
  return pending;
}
