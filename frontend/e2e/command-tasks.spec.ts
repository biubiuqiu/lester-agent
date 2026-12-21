import { test as base, expect, type Page } from "@playwright/test";
import { WorkspaceApi, conversationId, prompt } from "./workspace-api";

const test = base.extend<{ api: WorkspaceApi }>({
  api: async ({ context, page }, runFixture) => {
    const api = new WorkspaceApi(), errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await api.install(context);
    try { await runFixture(api); expect(api.unexpected).toEqual([]); expect(errors).toEqual([]); }
    finally { await api.close(); }
  },
});
async function start(page: Page, api: WorkspaceApi) {
  await page.goto("/app/new");
  await page.getByLabel("邮箱", { exact: true }).fill("browser@example.test");
  await page.getByLabel("密码", { exact: true }).fill("fixture-password-123");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  const input = page.getByRole("textbox", { name: "消息输入框", exact: true });
  await input.fill(prompt); await input.press("Enter");
  await expect(page).toHaveURL(`/app/c/${conversationId}`);
  await expect(page.getByRole("button", { name: "停止生成", exact: true })).toBeVisible();
  await expect.poll(() => api.streamCount).toBeGreaterThan(0);
  api.finish();
  await expect(page.getByRole("button", { name: "停止生成", exact: true })).toHaveCount(0);
  await expect(page.locator(".chat-message.assistant")).toBeVisible();
  await input.fill("保留我的检查说明");
  return input;
}

async function openTasks(page: Page, mobile: boolean) {
  if (mobile) await page.getByRole("button", { name: "打开会话栏", exact: true }).click();
  await page.getByRole("button", { name: "最近会话", exact: true }).click();
  await page.getByRole("button", { name: "查看任务状态", exact: true }).click();
  return page.getByRole("dialog", { name: "任务状态", exact: true });
}

const now = new Date().toISOString();
const task = {
  run_id: "fixture-run", conversation_id: conversationId, title: "后台检查", project: "个人项目",
  agent: "Lester", state: "completed", started_at: now, completed_at: now, last_activity_at: now,
  background_commands: 1, unknown_commands: 0, queued: 0, deliverables: 0,
};

// The task feed is read-only. Command control and raw logs are not chat actions.
test("background commands survive run completion and paging without exposing controls or logs", async ({ page, context, api }, info) => {
  const cursors: string[] = [];
  await context.route("**/api/v1/tasks?*", route => {
    expect(route.request().method()).toBe("GET");
    const cursor = new URL(route.request().url()).searchParams.get("cursor");
    if (cursor) cursors.push(cursor);
    const tasks = cursor ? [task, { ...task, run_id: "second-run", conversation_id: "second-conversation", title: "第二项检查", background_commands: 2 }] : [task];
    return route.fulfill({ json: { tasks, next_cursor: cursor ? "" : "next-check", attention_count: 0, observed_at: now } });
  });
  const input = await start(page, api);
  const before = api.mutations.length;
  await expect(page.locator(".command-tasks, .background-command-notice")).toHaveCount(0);
  const dialog = await openTasks(page, info.project.name === "mobile");
  const first = dialog.locator(".cloud-task-card").filter({ hasText: "后台检查" });
  await expect(first).toContainText("已完成");
  await expect(first).toContainText("1 个会话后台命令运行中");
  await dialog.getByRole("button", { name: "加载更多" }).click();
  await expect(dialog.locator(".cloud-task-card")).toHaveCount(2);
  await expect(dialog).toContainText("2 个会话后台命令运行中");
  await expect(first).toContainText("1 个会话后台命令运行中");
  expect(cursors).toEqual(["next-check"]);
  await expect(dialog.getByRole("button", { name: /停止命令|查看日志/ })).toHaveCount(0);
  await expect(dialog.getByLabel("命令输出日志")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(input).toHaveText("保留我的检查说明");
  expect(api.mutations).toHaveLength(before);
});

test("a failed refresh preserves the unknown command count until a fresh response confirms it", async ({ page, context, api }, info) => {
  let state: "unknown" | "failed" | "confirmed" = "unknown";
  await context.route("**/api/v1/tasks?*", route => {
    expect(route.request().method()).toBe("GET");
    if (state === "failed") return route.fulfill({ status: 503, json: { error: "fixture unavailable" } });
    const tasks = [{ ...task, background_commands: 0, unknown_commands: state === "unknown" ? 1 : 0 }];
    return route.fulfill({ json: { tasks, next_cursor: "", attention_count: tasks[0].unknown_commands, observed_at: now } });
  });
  const input = await start(page, api);
  const before = api.mutations.length;
  const dialog = await openTasks(page, info.project.name === "mobile");
  const card = dialog.locator(".cloud-task-card");
  await expect(card).toContainText("1 个后台命令状态待确认");
  state = "failed";
  await dialog.getByRole("button", { name: "刷新任务" }).click();
  await expect(dialog.getByRole("alert")).toContainText("任务列表暂不可用");
  await expect(card).toContainText("1 个后台命令状态待确认");
  state = "confirmed";
  await dialog.getByRole("button", { name: "重试" }).click();
  await expect(card).not.toContainText("后台命令状态待确认");
  await expect(card).toContainText("后台检查");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await dialog.getByRole("button", { name: "关闭会话面板" }).click();
  await expect(input).toHaveText("保留我的检查说明");
  expect(api.mutations).toHaveLength(before);
});
