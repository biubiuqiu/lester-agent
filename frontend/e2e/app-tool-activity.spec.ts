import { test as base, expect } from "@playwright/test";
import { WorkspaceApi, conversationId } from "./workspace-api";

const test = base.extend<{ api: WorkspaceApi }>({ api: async ({ context, page }, run) => {
 const api = new WorkspaceApi(), errors: string[] = [];
 page.on("pageerror", error => errors.push(error.message));
 await api.install(context);
 await context.addCookies([{ name: "lester_access_token", value: "browser-test-access", url: "http://127.0.0.1:13020" }]);
 try { await run(api); expect(api.unexpected).toEqual([]); expect(errors).toEqual([]); } finally { await api.close(); }
} });

test("app tool progress names search and read accurately without cluttering the final reply", async ({ page, context, api }, info) => {
 const at = new Date().toISOString();
 api.conversation = { id: conversationId, project_id: "fixture-project", workspace_id: "fixture-workspace", created_by: "22222222-2222-4222-8222-222222222222", agent_slug: "lester", agent_name: "Lester", model_deployment_id: "fixture-model", title: "邮件交付日期", run_id: "fixture-run", run_status: "completed", pinned: false, created_at: at, updated_at: at };
 api.messages = [{ id: "user-source", role: "user", run_id: "fixture-run", seq: 1, content: "在连接的 Gmail 中查找交付日期", created_at: at }, { id: "assistant-result", role: "assistant", run_id: "fixture-run", seq: 8, content: "交付日期是 10 月 30 日，来源 mail1。", created_at: at }];
 const event = (id: number, type: string, payload: Record<string, unknown> = {}) => ({ id, type, payload, run_id: "fixture-run", conversation_id: conversationId, created_at: at });
 const events = [event(1,"RUN_STARTED"), event(2,"TOOL_STARTED",{tool:"list_app_connections",tool_call_id:"list",arguments:"{}"}), event(3,"TOOL_COMPLETED",{tool:"list_app_connections",tool_call_id:"list",result:{connections:[],read_only:true}}), event(4,"TOOL_STARTED",{tool:"read_app",tool_call_id:"search",arguments:JSON.stringify({provider:"gmail",action:"search",query:"newer_than:7d"})}), event(5,"TOOL_COMPLETED",{tool:"read_app",tool_call_id:"search",result:{provider:"gmail",items:[{id:"mail1",resource:"mail1"}],truncated:true}}), event(6,"TOOL_STARTED",{tool:"read_app",tool_call_id:"read",arguments:JSON.stringify({provider:"gmail",action:"read",resource:"mail1"})}), event(7,"TOOL_COMPLETED",{tool:"read_app",tool_call_id:"read",result:{provider:"gmail",items:[{id:"mail1",resource:"mail1",text:"Delivery date: 2026-10-30"}],truncated:false}}), event(8,"RUN_COMPLETED")];
 await context.route(`**/api/v1/conversations/${conversationId}/events/history`, route => route.fulfill({json:{events}}));
 await page.goto(`/app/c/${conversationId}`);
 const input = page.getByRole("textbox",{name:"消息输入框",exact:true}); await input.fill("保留我的追问草稿");
 await expect(page.locator(".conversation-stream")).toContainText("交付日期是 10 月 30 日");
 const group = page.locator(".conversation-stream .tool-progress-note");
 await expect(group).toBeVisible();
 await expect(group).toHaveJSProperty("open", false);
 await group.locator("summary").press("Enter");
 const calls = group.locator(".tool-progress-list [role=button][aria-expanded]");
 await expect(calls).toHaveCount(3);
 await expect(calls.first()).toContainText("list_app_connections");
 const reads = calls.filter({ hasText: "read_app" });
 await expect(reads).toHaveCount(2);
 await reads.first().press("Space");
 await expect(group.locator(".astryx-code-block").filter({ hasText: "newer_than:7d" })).toContainText("search");
 await reads.last().press("Space");
 await expect(group.locator(".astryx-code-block").filter({ hasText: "mail1" })).toContainText("read");
 await expect(group).not.toContainText("Delivery date:");
 await expect(input).toHaveText("保留我的追问草稿"); expect(api.mutations).toEqual([]);
 await page.screenshot({path:info.outputPath("app-tool-progress.png"),fullPage:true});
});

test("a live tool expands inline and keeps streaming output private without losing its selection or draft", async ({ page, api }, info) => {
 await page.goto("/app/new");
 const input = page.getByRole("textbox", { name: "消息输入框", exact: true });
 await input.fill("检查项目说明");
 await input.press("Enter");
 await expect(page).toHaveURL(`/app/c/${conversationId}`);
 await expect.poll(() => api.streamCount).toBeGreaterThan(0);
 const waiting = page.locator(".conversation-stream .session-first-output");
 await expect(waiting).toBeVisible();
 await expect(page.locator(".session-heading .session-first-output")).toHaveCount(0);
 const stopAction = page.getByRole("button", { name: "停止生成", exact: true });
 const stopPosition = await stopAction.boundingBox();
 await input.fill("问题解决后再发送这条补充");
 api.toolEvent("TOOL_STARTED", { tool: "bash", tool_call_id: "fixture-tool", arguments: '{"command":"printf fixture"}' });
 const call = page.locator(".conversation-stream .tool-progress-note");
 const summary = call.locator("summary");
 await expect(summary).toHaveAttribute("data-active", "true");
 await expect(summary.locator(".activity-mark")).toBeVisible();
 await expect(summary.locator(":scope > span").first()).toHaveCSS("animation-name", "none");
 await expect(waiting).toHaveCount(0);
 await expect(page.locator(".next-task-queue")).toHaveText("排队");
 await expect(page.locator(".next-task-queue")).toHaveAttribute("aria-keyshortcuts", "Enter");
 await expect(page.locator(".current-task-supplement [data-action-icon=corner-down-left]")).toHaveCount(0);
 if (info.project.name === "desktop") {
   await expect(page.locator(".next-task-queue [data-action-icon=corner-down-left]")).toBeVisible();
   expect((await stopAction.boundingBox())!.x).toBeCloseTo(stopPosition!.x, 0);
 } else {
   await expect(page.locator(".current-task-short")).toBeVisible();
 }
 await expect(summary).toContainText("正在：运行命令");
 await summary.press("Enter");
 const toggle = call.locator(".tool-progress-list [role=button][aria-expanded]").filter({ hasText: "bash" });
 await expect(summary.locator(".activity-mark > span").first()).toHaveCSS("animation-name", "none");
 await expect(call.locator(".tool-activity.running .themed-activity")).toBeVisible();
 await toggle.press("Enter");
 await expect(call.locator(".astryx-code-block")).toContainText("printf fixture");
 api.toolEvent("COMMAND_OUTPUT", { tool_call_id: "fixture-tool", stdout: "fixture output\n", stderr: "" });
 await expect(call).not.toContainText("fixture output");
 await expect(toggle).toBeFocused();
 api.permissionEvent("PERMISSION_REQUESTED", { tool: "bash", permission_id: "p1" });
 await expect(summary.locator('[data-action-icon="clock"]')).toBeVisible();
 await expect(summary.locator(".activity-mark")).toHaveCount(0);
 await expect(toggle).toBeFocused();
 api.permissionEvent("PERMISSION_RESPONDED", { tool: "bash", permission_id: "p1", status: "approved" });
 await expect(summary).toHaveAttribute("data-active", "true");
 await expect(toggle).toBeFocused();
 const composer = page.locator(".session-chat .astryx-chat-composer");
 const supplement = (await composer.getByRole("button", { name: "补充当前任务", exact: true }).boundingBox())!;
 const queue = (await composer.getByRole("button", { name: "发送到队列", exact: true }).boundingBox())!;
 const stop = (await composer.getByRole("button", { name: "停止生成", exact: true }).boundingBox())!;
 expect(supplement.x).toBeLessThan(queue.x);
 expect(queue.x).toBeLessThan(stop.x);
 expect(supplement.y + supplement.height / 2).toBeCloseTo(queue.y + queue.height / 2, 0);
 expect(stop.y + stop.height / 2).toBeCloseTo(queue.y + queue.height / 2, 0);
 if (info.project.name === "mobile") {
   const permission = (await composer.getByRole("button", { name: "权限设置", exact: true }).boundingBox())!;
   const model = (await composer.locator(".composer-model-picker").boundingBox())!;
   expect(permission.y).toBeCloseTo(model.y, 0);
 }
 await page.screenshot({ path: info.outputPath("tool-running-inline.png") });
 api.toolEvent("TOOL_COMPLETED", { tool: "bash", tool_call_id: "fixture-tool", result: { stdout: "fixture output\n", exit_code: 0 } });
 await expect(summary).toContainText("已完成：运行命令");
 await expect(call.locator(".activity-mark")).toHaveCount(0);
 await expect(toggle).toBeFocused();
 await expect(call.locator(".astryx-code-block")).toContainText("printf fixture");
 await expect(call).not.toContainText("fixture output");
 await expect(input).toHaveText("问题解决后再发送这条补充");
 api.modelEvent("MODEL_STARTED");
 await expect(summary).toContainText("正在生成回复");
 await expect(summary.locator(".activity-mark")).toBeVisible();
 api.modelEvent("MODEL_DELTA", { delta: "处理中间结果" });
 await expect(summary.locator(".activity-mark")).toHaveCount(0);
 await expect(toggle).toBeFocused();
 if (info.project.name === "mobile") {
   await page.setViewportSize({ width: 320, height: page.viewportSize()!.height });
   for (const name of ["权限设置", "补充当前任务", "发送到队列", "停止生成"]) {
     const button = (await composer.getByRole("button", { name, exact: true }).boundingBox())!;
     expect(button.x).toBeGreaterThanOrEqual(0);
     expect(button.x + button.width).toBeLessThanOrEqual(320);
   }
 }
});
