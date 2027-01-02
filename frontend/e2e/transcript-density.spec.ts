import { test as base, expect, type Page } from "@playwright/test";
import { WorkspaceApi, conversationId, prompt } from "./workspace-api";

const progress = "明白了，我会先检查当前资料，再生成可以直接评审的文档。";
const finalReply = "文档已生成：`index.html`。\n\n## 交付内容\n\n- 目标与功能范围\n- 可核对的验收标准\n\n## 验证与限制\n\n这是固定浏览器测试资料，内容仍需人工确认。";
const test = base.extend<{ api: WorkspaceApi }>({ api: async ({ context, page }, runFixture) => {
  const api = new WorkspaceApi(), errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error" && !/Failed to load resource:.*status of 401\b/.test(message.text())) errors.push(message.text()); });
  await api.install(context);
  try { await runFixture(api); expect(api.unexpected).toEqual([]); expect(errors).toEqual([]); } finally { await api.close(); }
} });
async function start(page: Page, api: WorkspaceApi) {
  await page.goto("/app/new"); await expect(page).toHaveTitle(/Lester/);
  await page.getByLabel("邮箱", { exact: true }).fill("browser@example.test");
  await page.getByLabel("密码", { exact: true }).fill("fixture-password-123");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  const input = page.getByRole("textbox", { name: "消息输入框", exact: true });
  await input.fill(prompt); await input.press("Enter");
  await expect(page).toHaveURL(`/app/c/${conversationId}`);
  await expect.poll(() => api.streamCount).toBeGreaterThan(0);
  return input;
}
async function completedTranscript(page: Page, api: WorkspaceApi) {
  api.finish();
  const at = new Date().toISOString();
  Object.assign(api.messages[0], { run_id: "fixture-run", seq: 1 });
  Object.assign(api.messages.at(-1)!, { content: finalReply, run_id: "fixture-run", seq: 3 });
  const event = (id: number, type: string, payload: Record<string, unknown> = {}) => ({ id, type, payload, run_id: "fixture-run", conversation_id: conversationId, created_at: at });
  const events = [event(100, "RUN_STARTED", { input_message_id: api.messages[0].id }), event(101, "MODEL_STARTED"), event(102, "MODEL_DELTA", { delta: progress }), event(103, "MODEL_COMPLETED", { message_id: "progress-message" }), ...Array.from({ length: 10 }, (_, i) => [event(104 + i * 2, "TOOL_STARTED", { tool: "read", arguments: { file_path: `reference-${i}.txt` } }), event(105 + i * 2, "TOOL_COMPLETED", { tool: "read", result: { content: "fixture" } })]).flat(), event(124, "CONTEXT_COMPACTING"), event(125, "CONTEXT_COMPACTION_FAILED", { prior_checkpoint_preserved: true }), event(126, "MODEL_STARTED"), event(127, "MODEL_DELTA", { delta: finalReply }), event(128, "MODEL_COMPLETED", { message_id: "fixture-assistant" }), event(129, "RUN_COMPLETED")];
  await page.context().route(`**/api/v1/conversations/${conversationId}/events/history`, route => route.fulfill({ json: { events } }));
  await page.reload();
  await expect(page.locator(".chat-message.assistant")).toContainText("验证与限制");
}

test("completed transcript folds narration and all calls behind one disclosure", async ({ page, api }, info) => {
  await start(page, api); await completedTranscript(page, api);
  const input = page.getByRole("textbox", { name: "消息输入框", exact: true });
  await input.fill("保留我的反馈草稿");
  const stream = page.locator(".conversation-stream");
  const tools = stream.locator(".tool-progress-note");
  await expect(tools).toHaveCount(1);
  await expect(tools).toHaveJSProperty("open", false);
  await expect(stream).not.toContainText(progress);
  await expect(stream.locator(".chat-message.assistant")).toHaveCount(1);
  await expect(page.locator(".delivery-receipt, .conversation-records")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("conversation-reading.png") });
  await tools.locator("summary").click();
  await expect(tools.locator(".tool-progress-message")).toContainText(progress);
  const reads = tools.locator(".tool-progress-list [role=button][aria-expanded]").filter({ hasText: "read" });
  await expect(reads).toHaveCount(10);
  await reads.last().click();
  await expect(tools.locator(".astryx-code-block").filter({ hasText: "reference-9.txt" })).toBeVisible();
  await expect(tools).not.toContainText("fixture");
  await page.screenshot({ path: info.outputPath("process-on-demand.png") });
  await tools.locator("summary").click();
  await expect(stream).not.toContainText(progress);
  await expect(input).toHaveText("保留我的反馈草稿");
  expect(api.mutations.filter(item => /respond|inputs/.test(item.path))).toHaveLength(0);
});

test("streaming handoff keeps one reply and an empty process stays hidden", async ({ page, api }) => {
  const input = await start(page, api), stream = page.locator(".conversation-stream");
  await input.fill("输出时还在写的草稿");
  api.modelEvent("MODEL_STARTED"); api.modelEvent("MODEL_DELTA", { delta: progress });
  await expect(stream.locator(".assistant-progress .astryx-markdown")).toHaveText(progress);
  await expect(stream.locator(".tool-progress-note")).not.toBeVisible();
  api.modelEvent("MODEL_COMPLETED", { message_id: "hidden-progress" });
  api.modelEvent("MODEL_STARTED");
  await expect(stream.locator(".assistant-progress .astryx-markdown")).toHaveCount(0);
  await expect(stream.locator(".tool-progress-note")).toBeVisible();
  api.modelEvent("MODEL_DELTA", { delta: "正在写最终回答" });
  await expect(stream.locator(".assistant-progress .astryx-markdown")).toHaveText("正在写最终回答");
  api.modelEvent("MODEL_DELTA", { delta: "，不会重复。" });
  await expect(stream.locator(".assistant-progress .astryx-markdown")).toHaveText("正在写最终回答，不会重复。");
  api.modelEvent("MODEL_COMPLETED", { message_id: "fixture-assistant" }); api.finish();
  api.messages.at(-1)!.content = "正在写最终回答，不会重复。";
  await expect(stream.locator(".chat-message.assistant")).toHaveText(/正在写最终回答，不会重复。/);
  await expect(stream.locator(".assistant-progress .astryx-markdown")).toHaveCount(0);
  await expect(stream.locator(".chat-message.assistant")).toHaveCount(1);
  await expect(stream).not.toContainText(progress);
  const history = stream.locator(".tool-progress-note");
  await expect(history).toHaveJSProperty("open", false);
  await history.locator("summary").click();
  await expect(history.locator(".tool-progress-message")).toHaveText(progress);
  await expect(history).not.toContainText("正在写最终回答，不会重复。");
  await expect(input).toHaveText("输出时还在写的草稿");
  expect(api.mutations.filter(item => /respond|inputs/.test(item.path))).toHaveLength(0);
});

test("an unfinished operation stays explicit after completion instead of showing a spinner or success", async ({ page, api }) => {
  await start(page, api);
  // This completed run only attempted a read and produced no deliverable.
  api.conversation!.run_status = "completed";
  const at = new Date().toISOString();
  const event = (id: number, type: string, payload: Record<string, unknown> = {}) => ({ id, type, payload, run_id: "fixture-run", conversation_id: conversationId, created_at: at });
  await page.context().route(`**/api/v1/conversations/${conversationId}/events/history`, route => route.fulfill({ json: { events: [event(100, "RUN_STARTED"), event(101, "TOOL_STARTED", { tool: "read", arguments: { file_path: "unknown.txt" } }), event(102, "RUN_COMPLETED")] } }));
  await page.reload();
  await page.locator(".tool-progress-note > summary").click();
  const row = page.locator(".conversation-stream .tool-activity.unknown");
  const trigger = row.getByRole("button", { name: "操作结果尚未确认" });
  await expect(trigger).toBeVisible();
  if (await trigger.getAttribute("aria-expanded") === "false") await trigger.click();
  await expect(row.getByText("unknown.txt", { exact: false })).toBeVisible();
  await expect(row.locator('.activity-mark, .astryx-spinner, [data-action-icon="circle-check"]')).toHaveCount(0);
  await expect(page.locator(".conversation-stream")).not.toContainText("已完成：读取文件");
});

test("an OpenUI chart survives the streamed reply handoff and reload", async ({ page, api }) => {
  await start(page, api);
  const stream = page.locator(".conversation-stream");
  const first = 'Sales by month\n\n```openui\nroot = Chart("bar", "Orders", ';
  const last = '["Jan", "Feb"], [2, 5])\n```\n\nFebruary had more orders.';
  api.modelEvent("MODEL_STARTED");
  api.modelEvent("MODEL_DELTA", { delta: first });
  await expect(stream).toContainText("Sales by month");
  api.modelEvent("MODEL_DELTA", { delta: last });
  const chart = stream.locator("figure").filter({ hasText: "Orders" });
  await expect(chart).toContainText("Feb");
  api.modelEvent("MODEL_COMPLETED", { message_id: "fixture-assistant" });
  api.finish();
  api.messages.at(-1)!.content = first + last;
  await expect(stream.locator(".chat-message.assistant figure")).toHaveCount(1);
  await page.reload();
  await expect(chart).toHaveCount(1);
  await expect(stream).toContainText("February had more orders.");
});

test("a live reply fades only new prose and never rewinds after reduced motion", async ({ page, api }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const draft = await start(page, api);
  await draft.fill("保留草稿");
  const live = page.locator(".assistant-progress .astryx-markdown");
  api.modelEvent("MODEL_STARTED");
  api.modelEvent("MODEL_DELTA", { delta: "周六下午" });
  await expect(live).toHaveText("周六下午");
  const first = live.locator(".reply-ink").first();
  await expect(first).toHaveCSS("animation-name", "reply-ink");
  await first.evaluate(el => el.setAttribute("data-first-ink", ""));
  api.modelEvent("MODEL_DELTA", { delta: "阅读 **计划" });
  await expect(live.locator("strong")).toHaveText("计划");
  await expect(first).toHaveAttribute("data-first-ink", "");
  await expect(draft).toBeFocused();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(live.locator(".reply-ink")).toHaveCount(0);
  api.modelEvent("MODEL_DELTA", { delta: "**，打开 `notes.txt`。" });
  await expect(live.locator("code")).toHaveText("notes.txt");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  api.modelEvent("MODEL_DELTA", { delta: " 📚" });
  await expect(live).toHaveText("周六下午阅读 计划，打开 notes.txt。 📚");
  await expect(live.locator(".reply-ink")).toHaveCount(0);
  api.modelEvent("MODEL_COMPLETED", { message_id: "fixture-assistant" });
  await expect(page.locator(".assistant-progress[data-streaming]")).toHaveCount(0);
  await expect(live).toHaveText("周六下午阅读 计划，打开 notes.txt。 📚");
});

test("a burst of streamed prose still reveals grouped words and preserves formatting", async ({ page, api }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await start(page, api);
  const live = page.locator(".assistant-progress .astryx-markdown");
  api.modelEvent("MODEL_STARTED");
  const lead = "本周到店人数共 526 人，周六达到最高峰，共 126 人。";
  api.modelEvent("MODEL_DELTA", { delta: lead });
  await expect(live).toHaveText(lead);
  await expect(live.locator(".reply-ink").last()).toHaveCSS("animation-name", "reply-ink");
  api.modelEvent("MODEL_DELTA", { delta: "占比 **24%" });
  await expect(live.locator("strong")).toHaveText("24%");
  api.modelEvent("MODEL_DELTA", { delta: "**。" });
  api.modelEvent("MODEL_COMPLETED", { message_id: "fixture-assistant" });
  await expect(live).toHaveText(lead + "占比 24%。");
  await expect(live.locator(".reply-ink")).toHaveCount(0);
});
