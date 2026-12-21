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
  await expect.poll(() => api.streamCount).toBeGreaterThan(0);
  return input;
}

test("context organization keeps estimates private and preserves the active draft", async ({ page, api }, info) => {
  const input = await start(page, api);
  await input.fill("整理过程中保留的追问草稿");
  api.contextEvent("CONTEXT_COMPACTING", { request_index: 2 });
  await expect(page.getByRole("button", { name: "停止生成", exact: true })).toBeVisible();
  api.contextEvent("CONTEXT_COMPACTED", { checkpoint_id: "fixture-cp", through_seq: 20, source_count: 16, estimated_before: 54000, estimated_after: 18000, source: "estimated" });
  api.modelEvent("MODEL_STARTED");
  api.modelEvent("MODEL_DELTA", { delta: "继续生成回复" });
  await expect(page.locator(".assistant-progress")).toContainText("继续生成回复");
  await expect(page.locator(".conversation-stream")).not.toContainText(/fixture-cp|54000|18000|正在整理历史上下文/);
  await expect(input).toHaveText("整理过程中保留的追问草稿");
  await expect(page.locator(".chat-message.user").filter({ hasText: prompt })).toHaveCount(1);
  expect(api.mutations.filter(item => item.path.endsWith("/messages"))).toHaveLength(1);
  await page.screenshot({ path: info.outputPath("context-checkpoint-receipt.png") });
});

test("failed compaction leaves the draft intact and interrupted work cannot stay in progress", async ({ page, api }) => {
  const input = await start(page, api);
  await input.fill("失败后仍然保留的草稿");
  api.contextEvent("CONTEXT_COMPACTING");
  api.contextEvent("CONTEXT_COMPACTION_FAILED", { prior_checkpoint_preserved: true, error_kind: "protocol" });
  api.modelEvent("MODEL_STARTED");
  api.modelEvent("MODEL_DELTA", { delta: "继续检查" });
  await expect(page.locator(".assistant-progress")).toContainText("继续检查");
  await expect(page.locator(".conversation-stream")).not.toContainText(/protocol|历史已整理/);
  await expect(input).toHaveText("失败后仍然保留的草稿");
  api.contextEvent("CONTEXT_COMPACTING");
  api.failRun("fixture interruption");
  await expect(page.locator(".run-failure-mark")).toBeVisible();
  await expect(page.locator(".assistant-progress[data-streaming]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "停止生成", exact: true })).toHaveCount(0);
  await expect(input).toHaveText("失败后仍然保留的草稿");
});
