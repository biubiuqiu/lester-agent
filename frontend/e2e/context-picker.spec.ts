import { test, expect, type Locator, type Page } from "@playwright/test";
import { WorkspaceApi, conversationId, prompt } from "./workspace-api";

async function login(page: Page) {
  await page.goto("/app/new");
  await page.getByLabel("邮箱", { exact: true }).fill("browser@example.test");
  await page.getByLabel("密码", { exact: true }).fill("fixture-password-123");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "消息输入框", exact: true })).toBeVisible();
}

async function exposed(option: Locator) {
  await expect.poll(() => option.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const front = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth && !!front && element.contains(front);
  })).toBe(true);
}

for (const existing of [false, true]) {
  test(`context picker is clickable and keyboard accessible in ${existing ? "existing" : "new"} conversations`, async ({ page, context }, testInfo) => {
    const api = new WorkspaceApi();
    api.skillCatalog = Array.from({ length: 8 }, (_, i) => ({ id: `skill-${i}`, slug: `skill-${i}`, name: `项目背景${i + 1}`, description: "目标、受众和交付要求。", version: "1.0", source: "user", size_bytes: 100 }));
    await api.install(context);
    const errors: string[] = [], consoleErrors: string[] = [];
    page.on("console", message => { if (message.type() === "error" && !message.text().includes("status of 401")) consoleErrors.push(message.text()); });
    page.on("pageerror", error => errors.push(error.message));
    try {
      await login(page);
      const composer = page.getByRole("textbox", { name: "消息输入框", exact: true });
      if (existing) {
        await composer.fill(prompt); await composer.press("Enter");
        await expect(page).toHaveURL(`/app/c/${conversationId}`);
        // A shorter viewport exercises the space available when a mobile keyboard opens.
        await page.setViewportSize({ width: testInfo.project.use.viewport!.width, height: 480 });
      }
      await composer.fill("保留这个草稿 ");

      await page.getByRole("button", { name: "添加内容", exact: true }).click();
      await page.locator(".mention-actions").getByRole("button", { name: "Skill" }).click();
      const options = page.getByRole("listbox", { name: "引用对象" }).getByRole("option");
      await expect(options).toHaveCount(8);
      const rows = await options.evaluateAll(elements => elements.map(element => {
        const row = element.getBoundingClientRect();
        const text = document.createRange();
        text.selectNodeContents(element);
        return { top: row.top, bottom: row.bottom, text: text.getBoundingClientRect().bottom };
      }));
      for (const [index, row] of rows.entries()) {
        expect(row.text).toBeLessThanOrEqual(row.bottom + 1);
        if (index) expect(rows[index - 1].bottom).toBeLessThanOrEqual(row.top + 1);
      }
      await page.screenshot({ path: testInfo.outputPath("context-picker.png") });
      await exposed(options.first());
      if (!existing) {
        await page.setViewportSize({ width: testInfo.project.use.viewport!.width, height: 600 });
        await exposed(options.first());
      }
      if (existing) {
        for (let i = 0; i < 7; i++) await composer.press("ArrowDown");
        await expect(options.last()).toHaveAttribute("aria-selected", "true");
        await exposed(options.last());
        await composer.press("Enter");
      } else {
        await options.last().scrollIntoViewIfNeeded(); await exposed(options.last());
        await options.last().click();
      }
      await expect(page.locator(".context-references")).toContainText("@项目背景8");
      await expect(composer).toHaveText("保留这个草稿 ");
      await expect(options).toHaveCount(0);
      await composer.fill("保留这个草稿 @项目背景2");
      await expect(options).toHaveCount(1); await exposed(options.first());
      await composer.press("Escape");
      await expect(options).toHaveCount(0);
      await expect(composer).toHaveText("保留这个草稿 @项目背景2");

      await page.getByRole("button", { name: "添加内容", exact: true }).click();
      await page.locator(".mention-actions").getByRole("button", { name: "Skill" }).click();
      await expect(options).toHaveCount(7);
      const outside = page.getByRole("toolbar", { name: "会话", exact: true });
      await outside.click({ position: { x: 1, y: 1 } });
      await expect(options).toHaveCount(0);
      expect(consoleErrors).toEqual([]);
      expect(api.mutations.filter(item => item.path.endsWith("/messages"))).toHaveLength(existing ? 1 : 0);
      expect(api.unexpected).toEqual([]); expect(errors).toEqual([]);
    } finally { await api.close(); }
  });
}
