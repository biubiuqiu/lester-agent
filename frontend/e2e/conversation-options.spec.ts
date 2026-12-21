import { openWorkspaceFile } from "./workspace-actions";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { translator } from "../src/lib/i18n";
import { WorkspaceApi, conversationId, prompt } from "./workspace-api";

for (const locale of ["zh-CN", "fr"] as const) {
  test.describe(locale, () => {
    test.use({ locale });
    test("model options fit without moving the header and explicit previews preserve drafts", async ({ page, context }, info) => {
      const t = translator(locale === "zh-CN" ? {} : JSON.parse(readFileSync(join(process.cwd(), `src/lib/i18n/messages/${locale}.json`), "utf8")));
      const api = new WorkspaceApi();
      api.modelName = "deepseek-v4-flash-vision-exp-long-provider-name";
      await api.install(context);
      await context.addCookies([{ name: "lester_locale", value: locale, url: "http://127.0.0.1:13020" }]);
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      try {
        await page.goto("/app/new");
        await page.getByLabel(t("邮箱"), { exact: true }).fill("browser@example.test");
        await page.getByLabel(t("密码"), { exact: true }).fill("fixture-password-123");
        await page.getByRole("button", { name: t("登录"), exact: true }).click();
        page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
        const composer = page.getByRole("textbox", { name: t("消息输入框"), exact: true });
        await composer.fill(prompt);
        await composer.press("Enter");
        await expect(page).toHaveURL(`/app/c/${conversationId}`);
        await expect(page.locator(".sidebar-footer")).toContainText("browser@example.test");
        await expect(page.getByRole("button", { name: t("停止生成"), exact: true })).toBeVisible();
        await expect.poll(() => api.streamCount).toBeGreaterThan(0);
        api.finish();
        await expect(page.locator(".chat-message.assistant")).toBeVisible();
        const panel = page.locator(".computer-panel");
        const compact = info.project.name === "mobile";
        await page.setViewportSize(compact ? { width: 320, height: 839 } : { width: 1100, height: 960 });
        await composer.fill("保留正在写的草稿");
        const mutations = api.mutations.length;
        const header = page.locator(".session-toolbar");
        const workspace = header.locator(".workspace-panel-button");
        await expect(workspace).toHaveAttribute("aria-expanded", "false");
        await expect(workspace).toHaveAccessibleName(t("打开工作区面板"));
        await expect(panel).toBeHidden();
        const trigger = page.locator(".composer-model-picker [role=combobox]");
        await expect(trigger).toBeEnabled();
        await page.locator(".workspace-shell").evaluate(async element => {
          await Promise.all(element.getAnimations().map(animation => animation.finished.catch(() => {})));
        });
        const before = (await header.boundingBox())!;
        await trigger.click();
        const popup = page.getByRole("listbox");
        const model = popup.getByRole("option", { name: api.modelName });
        await expect(model).toBeVisible();
        await expect.poll(() => model.locator(".model-option-name").evaluate(node =>
          node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1
        )).toBe(true);
        await expect(trigger).toHaveAttribute("aria-expanded", "true");
        await expect.poll(() => popup.evaluate(element => {
          const rect = element.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= innerWidth + 1 && rect.top >= 0 && rect.bottom <= innerHeight + 1;
        })).toBe(true);
        expect(await header.boundingBox()).toEqual(before);
        await page.screenshot({ path: info.outputPath("options-open.png") });
        await page.keyboard.press("Escape");
        await expect(popup).toBeHidden();
        await expect(trigger).toBeFocused();
        await trigger.click();
        await expect(popup).toBeVisible();
        if (compact) {
          // The mobile model sheet intentionally covers the composer.
          await expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
          await page.touchscreen.tap(12, 12);
        } else await composer.click();
        await expect(popup).toBeHidden();
        await expect(composer).toHaveText("保留正在写的草稿");
        await openWorkspaceFile(page, "index.html");
        const frame = panel.locator('iframe[title="index.html preview"]');
        await expect(frame).toBeVisible();
        await expect(frame).toHaveAttribute("sandbox", "allow-scripts");
        await panel.locator(".close-files-panel").click();
        await expect(workspace).toHaveAttribute("aria-expanded", "false");
        await expect(composer).toHaveText("保留正在写的草稿");
        expect(api.mutations).toHaveLength(mutations);
        expect(api.unexpected).toEqual([]);
        expect(errors).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      } finally { await api.close(); }
    });
  });
}
