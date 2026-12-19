import { test as base, expect, type Page } from "@playwright/test";
import { WorkspaceApi, conversationId, prompt } from "./workspace-api";
const test = base.extend<{ api: WorkspaceApi }>({ api: async ({ context }, run) => { const api = new WorkspaceApi(); await api.install(context); try { await run(api); expect(api.unexpected).toEqual([]); } finally { await context.close(); await api.close(); } } });
async function start(page: Page) {
 await page.goto("/app/new"); await page.getByLabel("邮箱",{exact:true}).fill("browser@example.test"); await page.getByLabel("密码",{exact:true}).fill("fixture-password-123"); await page.getByRole("button",{name:"登录",exact:true}).click();
 const input=page.getByRole("textbox",{name:"消息输入框",exact:true});await input.fill(prompt);await input.press("Enter");await expect(page).toHaveURL(`/app/c/${conversationId}`);await expect(input).toBeVisible();return input;
}
test("the one-line composer recap closes on dismiss or the next message", async ({ page, api }) => {
  const input = await start(page);
  await expect.poll(() => api.streamCount).toBeGreaterThan(0);
  api.finish();
  await page.reload();
  const recap = page.getByRole("region", { name: "会话回顾", exact: true });
  const open = async () => { await input.fill("/recap"); await input.press("Enter"); await expect(recap).toBeVisible(); };
  const before = api.mutations.length;
  const top = (await input.boundingBox())!.y;
  await open();
  await expect(recap).toContainText("已保存 index.html");
  const bounds = (await recap.boundingBox())!;
  expect(bounds.height).toBeLessThan(40);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(top);
  expect((await input.boundingBox())!.y).toBe(top);
  await input.fill("保留这份草稿");
  await recap.getByRole("button", { name: "关闭回顾" }).click();
  await expect(recap).toHaveCount(0);
  await expect(input).toBeFocused();
  await expect(input).toHaveText("保留这份草稿");
  await open();
  await recap.getByRole("button", { name: "会话回顾", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "自动回顾" }).click();
  await page.reload();
  await open();
  await recap.getByRole("button", { name: "会话回顾", exact: true }).click();
  await expect(page.getByRole("menuitemcheckbox", { name: "自动回顾" })).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Escape");
  expect(api.mutations).toHaveLength(before);
  await input.fill("下一条消息");
  await input.press("Enter");
  await expect(recap).toHaveCount(0);
  await expect.poll(() => api.mutations.some(item => item.body?.content === "下一条消息")).toBe(true);
});
test("return recap waits for new evidence and never opens over an unsent draft",async({page,api},info)=>{
 const input=await start(page);await expect.poll(()=>api.streamCount).toBeGreaterThan(0);let now=Date.now();await page.clock.setFixedTime(now);await input.fill("离开前未发送的文字");
 const visibility=async(hidden:boolean)=>page.evaluate(value=>{Object.defineProperty(document,"hidden",{configurable:true,value});document.dispatchEvent(new Event("visibilitychange"));},hidden);
 await visibility(true);now+=120001;await page.clock.setFixedTime(now);api.toolEvent("TOOL_STARTED",{tool:"bash",arguments:{command:"pwd",description:"查看工作目录"}});await expect(page.locator(".tool-progress-note > summary")).toHaveText("查看工作目录");await visibility(false);
 await expect(page.getByRole("region",{name:"会话回顾",exact:true})).toHaveCount(0);await expect(input).toHaveText("离开前未发送的文字");await expect(input).toBeFocused();
 await input.fill("");await visibility(true);now+=120001;await page.clock.setFixedTime(now);api.toolEvent("TOOL_COMPLETED",{tool:"bash"});api.toolEvent("TOOL_STARTED",{tool:"bash",arguments:{command:"ls",description:"列出文件"}});await expect(page.locator(".tool-progress-note > summary")).toHaveText("列出文件");await visibility(false);
 await expect(page.getByRole("region",{name:"会话回顾",exact:true})).toBeVisible();await expect(input).toBeFocused();await page.screenshot({path:info.outputPath("automatic-recap.png")});
});
test("stopping a task preserves the draft without recovery controls",async({page,api})=>{
 const input=await start(page);await input.fill("保留我的补充");api.conversation!.run_status="cancelled";await page.reload();await expect(page.locator(".composer-status")).toHaveText("已停止");
 await expect(page.getByRole("button",{name:/重试原任务|从当前结果继续/})).toHaveCount(0);await expect(input).toHaveText("保留我的补充");
});
test("the progress disclosure follows its label and shares the reply text margin", async ({ page, context, api }) => {
  await start(page);
  api.finish();
  const stamp = Date.parse(api.messages.at(-1)!.created_at);
  const events = [
    { type: "RUN_STARTED", payload: {} },
    ...Array.from({ length: 32 }, (_, index) => [
      { type: "TOOL_STARTED", payload: { tool: "bash", arguments: { command: "pwd", description: `查看工作目录 ${index + 1}` } } },
      { type: "TOOL_COMPLETED", payload: { tool: "bash" } },
    ]).flat(),
    { type: "RUN_COMPLETED", payload: {} },
  ].map((event, i, all) => ({ ...event, id: i + 1, run_id: "fixture-run", conversation_id: conversationId,
    created_at: new Date(stamp - 3000 + i * 3000 / (all.length - 1)).toISOString() }));
  await context.route(`**/api/v1/conversations/${conversationId}/events/history`, route => route.fulfill({ json: { events } }));
  await page.reload();
  const summary = page.locator(".tool-progress-note > summary");
  await expect(summary).toHaveText("思考了 3 秒");
  const label = (await summary.locator("span").first().boundingBox())!;
  const arrow = (await summary.locator(".tool-progress-chevron").boundingBox())!;
  const reply = (await page.locator(".chat-message.assistant").getByRole("paragraph").first().boundingBox())!;
  expect(arrow.x).toBeGreaterThanOrEqual(label.x + label.width);
  expect(Math.abs(label.x - reply.x)).toBeLessThanOrEqual(1);
  await summary.focus();
  await summary.press("Enter");
  await expect(page.locator(".tool-progress-list")).toContainText("查看工作目录");
  // Allow the resize observers and the next scroll frame to run.
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))));
  await expect(summary).toBeInViewport();
  await expect(page.locator(".tool-progress-list [aria-expanded]").first()).toBeInViewport();
  await summary.press("Enter");
  await expect(page.locator(".tool-progress-list")).toBeHidden();
});
