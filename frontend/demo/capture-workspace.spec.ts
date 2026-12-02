import { expect, test } from "@playwright/test";
import { conversationId, WorkspaceApi } from "../e2e/workspace-api";
import { sampleResultHTML } from "./sample-result";

test.use({ video: "off", reducedMotion: "reduce" });

test("capture the current task workspace with a sample HTML result", async ({ context, page }, info) => {
  const api = new WorkspaceApi();
  const at = new Date().toISOString();
  api.conversation = {
    id: conversationId, workspace_id: "fixture-workspace", created_by: "22222222-2222-4222-8222-222222222222",
    project_id: "fixture-project", agent_slug: "lester", agent_name: "Lester", title: "制作 Lester 的项目介绍页",
    model_deployment_id: "fixture-model", run_status: "completed", pinned: false, created_at: at, updated_at: at,
  };
  api.finish();
  api.writeFile("index.html", sampleResultHTML);
  api.messages = [
    { id: "sample-request", role: "user", content: "做一个简洁的 Lester 项目介绍页，突出开源、自部署和工作区体验。", created_at: at },
    { id: "sample-reply", role: "assistant", content: "介绍页已保存到 `index.html`。页面包含品牌主张、项目简介和 GitHub 入口，可以在右侧预览。", created_at: at },
  ];
  try {
    await api.install(context);
    await context.addCookies([
      { name: "lester_access_token", value: "browser-test-access", url: "http://127.0.0.1:13020", httpOnly: true },
      { name: "lester_locale", value: "zh-CN", url: "http://127.0.0.1:13020" },
    ]);
    await page.goto(`/app/c/${conversationId}?preview=index.html`);
    await page.getByRole("button", { name: "还原布局", exact: true }).click();
    await expect(page.getByRole("complementary", { name: "工作区功能", exact: true })).toBeVisible();
    await expect(page.getByRole("tab", { name: "index.html", exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(page.frameLocator('iframe[title="index.html preview"]').getByRole("heading", { name: "Make it happen." })).toBeVisible();
    await expect(page.getByRole("log")).toContainText("介绍页已保存");
    await page.getByRole("textbox", { name: "消息输入框", exact: true }).fill("再帮我看看手机上的排版。");
    const toolbar = (await page.locator(".session-toolbar > div").boundingBox())!;
    const panel = (await page.getByRole("complementary", { name: "工作区功能", exact: true }).boundingBox())!;
    const tabBar = (await page.locator(".computer-panel-header").boundingBox())!;
    const sidebarHeader = (await page.locator(".sidebar-brand-row").boundingBox())!;
    expect(toolbar.x + toolbar.width).toBeCloseTo(panel.x, 0);
    expect(toolbar.y + toolbar.height).toBeCloseTo(tabBar.y + tabBar.height, 0);
    expect(sidebarHeader.y + sidebarHeader.height / 2).toBeCloseTo(toolbar.y + toolbar.height / 2, 0);
    const reply = (await page.locator(".conversation-stream .chat-message.assistant").boundingBox())!;
    const composer = (await page.locator(".session-chat .astryx-chat-composer").boundingBox())!;
    expect(reply.x).toBeCloseTo(composer.x, 0);
    await page.screenshot({ path: info.outputPath("workspace-preview.png") });
    expect(api.mutations).toEqual([]);
    expect(api.unexpected).toEqual([]);
  } finally {
    await api.close();
  }
});
