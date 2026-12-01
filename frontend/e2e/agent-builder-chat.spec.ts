import { test, expect } from "@playwright/test";
import { WorkspaceApi } from "./workspace-api";

test("builder chat keeps a failed draft and applies suggestions only on request", async ({ page, context }) => {
  const api = new WorkspaceApi();
  await api.install(context);
  let sends = 0;
  try {
    await context.addCookies([{ name: "lester_access_token", value: "browser-test-access", url: "http://127.0.0.1:13020" }]);
    await context.route("**/api/v1/agent-builder/chat", route => {
      sends++;
      expect(route.request().postDataJSON().messages).toEqual([{ role: "user", content: "帮助梳理需求" }]);
      return sends === 1 ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: {
        reply: "草稿已就绪", draft: { name: "需求助手", description: "整理需求", instructions: "总结需求", skill_slugs: [] },
      } });
    });
    const agent = { id: "custom-agent", slug: "writer", name: "写作助手", description: "", instructions: "", skill_slugs: [], version: 1, builtin: false };
    await context.route("**/api/v1/agents/writer", route => route.fulfill({ json: agent }));
    await context.route("**/api/v1/agents/custom-agent/files", route => route.fulfill({ json: { files: [] } }));
    await page.goto("/app/agents/writer/edit");
    const builder = page.locator(".agent-builder");
    const composer = builder.locator(".astryx-chat-composer");
    const input = composer.getByRole("textbox", { name: "给 Agent 创建助手发消息" });
    const send = composer.getByRole("button", { name: "发送给创建助手" });
    await input.fill("帮助梳理需求");
    await input.dispatchEvent("keydown", { key: "Enter", isComposing: true });
    await input.press("Shift+Enter");
    await expect(input).toHaveText("帮助梳理需求\n");
    expect(sends).toBe(0);
    await input.press("Enter");
    await expect(builder.getByRole("alert")).toBeVisible();
    await expect(input).toHaveText("帮助梳理需求\n");
    await send.click();
    await expect(builder.getByRole("log").locator(".astryx-chat-message-bubble")).toHaveText([
      /说说你希望这个 Agent/, "帮助梳理需求", "草稿已就绪",
    ]);
    const name = page.getByLabel("名称", { exact: true });
    await expect(name).toHaveValue(agent.name);
    await builder.getByRole("button", { name: "应用到左侧表单" }).click();
    await expect(name).toHaveValue("需求助手");
    expect(sends).toBe(2);
  } finally { await api.close(); }
});
