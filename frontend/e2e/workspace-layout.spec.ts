import { openWorkspaceFile } from "./workspace-actions";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { translator, type Locale } from "../src/lib/i18n";
import { WorkspaceApi, prompt } from "./workspace-api";

for (const locale of ["zh-CN", "en", "ja", "ko", "fr", "es"] as Locale[]) {
  test.describe(locale, () => {
    test.use({ locale });
    test("focused task, stable file selection and accessible result panel", async ({ page, context }, testInfo) => {
      test.slow();
      const t = translator(locale === "zh-CN" ? {} : JSON.parse(readFileSync(join(process.cwd(), `src/lib/i18n/messages/${locale}.json`), "utf8")));
      const api = new WorkspaceApi();
      await api.install(context);
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      const compact = testInfo.project.name === "mobile";
      const expectReadingColumn = async () => {
        await expect.poll(() => page.evaluate(() => {
          const elements = [".session-heading > :first-child", ".session-chat-content", ".session-chat .composer"];
          const left = elements.map(selector => document.querySelector(selector)?.getBoundingClientRect().left ?? NaN);
          return Math.max(...left) - Math.min(...left);
        })).toBeLessThan(2);
      };
      try {
        await page.goto("/app/new");
        await page.getByLabel(t("邮箱"), { exact: true }).fill("browser@example.test");
        await page.getByLabel(t("密码"), { exact: true }).fill("fixture-password-123");
        await page.getByRole("button", { name: t("登录"), exact: true }).click();
        const composer = page.getByRole("textbox", { name: t("消息输入框"), exact: true });
        await expect(composer).toBeVisible();
        if (compact) {
          const initialViewport = page.viewportSize()!;
          await page.setViewportSize({ width: 320, height: initialViewport.height });
          const toolbar = page.locator(".new-chat-composer .astryx-chat-composer");
          for (const control of await toolbar.locator("button:visible, select:visible").all()) {
            const bounds = await control.boundingBox();
            expect(bounds!.width).toBeGreaterThan(25);
            expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(321);
          }
          expect((await toolbar.getByRole("combobox", { name: t("当前模型"), exact: true }).boundingBox())!.width).toBeGreaterThanOrEqual(90);
          await page.setViewportSize(initialViewport);
        }
        await page.screenshot({ path: testInfo.outputPath("new-task.png") });

        await page.getByRole("button", { name: t("选择 Agent"), exact: true }).click();
        await expect(page.getByRole("menu", { name: t("选择 Agent") })).toBeVisible();
        await page.getByRole("menuitem", { name: t("管理 Agent"), exact: true }).press("Escape");
        await expect(page.getByRole("menu", { name: t("选择 Agent") })).toHaveCount(0);
        await composer.fill(prompt);
        await composer.press("Enter");
        await expect(page.getByRole("button", { name: t("停止生成"), exact: true })).toBeVisible();
        await expect(page.locator(".computer-panel")).toBeHidden();
        const header = page.getByRole("toolbar", { name: t("会话"), exact: true });
        await expect(header.getByText("网页设计", { exact: true })).toBeVisible();
        await expect(header).not.toContainText(prompt);
        await expect(page.locator(".chat-message.user")).toContainText(prompt);
        await expect.poll(() => api.streamCount).toBeGreaterThan(0);
        if (!compact) await expectReadingColumn();
        await page.screenshot({ path: testInfo.outputPath("focused-task.png") });
        if (!compact) await composer.fill("阅读时保留的草稿");
        api.finish();
        const panel = page.locator(".computer-panel");
        const receipt = page.locator(".reply-file");
        await expect(receipt).toContainText("index.html");
        await expect(panel).toBeHidden();
        if (!compact) {
          await expect(composer).toHaveText("阅读时保留的草稿");
          await expect(composer).toBeFocused();
        }
        await receipt.click();
        const tabs = panel.getByRole("tablist", { name: t("工作区标签") });
        await expect(tabs.getByRole("tab", { name: "index.html", exact: true })).toBeVisible();
        await expect(panel.locator('iframe[title="index.html preview"]')).toBeVisible();
        await expect(panel.locator(".file-tree-pane")).toBeHidden();
        if (!compact) {
          await expect(composer).toHaveText("阅读时保留的草稿");
          const resizer = panel.getByRole("separator");
          await expect(resizer).toHaveAttribute("aria-valuenow", "400");
          await resizer.press("ArrowLeft");
          await expect(resizer).toHaveAttribute("aria-valuenow", "424");
          await expect.poll(async () => (await panel.boundingBox())?.width).toBeCloseTo(424, 0);
          await resizer.press("ArrowRight");
          await expect(resizer).toHaveAttribute("aria-valuenow", "400");
          await expect.poll(async () => (await panel.boundingBox())?.width).toBeCloseTo(400, 0);
          await expectReadingColumn();
          const bounds = await panel.boundingBox();
          expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
        } else {
          await expect(panel).toHaveAttribute("aria-modal", "true");
          expect(await panel.evaluate(element => element.matches(":modal"))).toBe(true);
          let browserChrome = false;
          for (let i = 0; i < 14; i++) {
            await page.keyboard.press("Tab");
            const focus = await page.evaluate(() => ({ inside: !!document.activeElement?.closest(".computer-panel"), browserChrome: !document.hasFocus() && document.activeElement === document.body }));
            expect(focus.inside || focus.browserChrome).toBe(true);
            if (browserChrome) expect(focus.inside).toBe(true);
            browserChrome = focus.browserChrome;
          }
          // Native modal focus may visit browser chrome, but never the covered app.
          if (browserChrome) { await page.keyboard.press("Tab"); expect(await page.evaluate(() => !!document.activeElement?.closest(".computer-panel"))).toBe(true); }
        }
        const viewport = page.viewportSize()!;
        await page.setViewportSize({ width: compact ? 320 : 1100, height: viewport.height });
        if (compact) {
          await expect.poll(async () => tabs.evaluate(nav => {
            const tab = nav.querySelector('[aria-selected="true"]')?.parentElement;
            if (!tab) return false;
            const frame = nav.getBoundingClientRect(), selected = tab.getBoundingClientRect();
            return selected.x >= frame.x - 1 && selected.right <= frame.right + 1;
          })).toBe(true);
          const controls = panel.locator(".computer-panel-header > button, #workspace-tab-add");
          for (const control of await controls.all()) {
            if (!await control.isVisible()) continue;
            const bounds = await control.boundingBox();
            expect(bounds!.x).toBeGreaterThanOrEqual(0);
            expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(321);
          }
        } else {
          await expectReadingColumn();
          const bounds = await panel.boundingBox();
          expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(1101);
          await panel.getByRole("button", { name: t("专注预览"), exact: true }).click();
          await expect.poll(() => panel.evaluate(element => element.matches(":modal"))).toBe(true);
          await page.keyboard.press("Escape");
          await expect(panel).toBeHidden();
          await page.getByRole("toolbar", { name: t("会话"), exact: true }).getByRole("button", { name: t("打开工作区面板"), exact: true }).click();
          await expect(panel).toBeVisible();
          expect(await panel.evaluate(element => element.matches(":modal"))).toBe(false);
        }
        await page.setViewportSize(viewport);
        await panel.getByLabel(t("添加工作区标签"), { exact: true }).first().click();
        await expect(panel.locator(".workspace-add-menu").getByRole("button", { name: t("终端"), exact: true })).toBeVisible();
        await panel.getByLabel(t("添加工作区标签"), { exact: true }).first().press("Escape");
        await expect(panel.locator(".workspace-add-menu")).toBeHidden();
        await expect(panel).toBeVisible();
        await panel.getByLabel(t("添加工作区标签"), { exact: true }).first().click();
        await panel.locator(".workspace-add-menu").getByRole("button", { name: t("技能"), exact: true }).click();
        await expect(panel.locator(".conversation-skills")).toBeVisible();
        await tabs.getByRole("tab", { name: "index.html", exact: true }).click();
        await expect(page.frameLocator('iframe[title="index.html preview"]').getByRole("heading", { name: "浏览器回归产物", exact: true })).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath("artifact-preview.png") });
        await panel.getByRole("button", { name: t("部署 HTML 站点"), exact: true }).click();
        await expect(page.locator(".deploy-dialog")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.locator(".deploy-dialog")).toHaveCount(0);
        await expect(panel).toBeVisible();
        await openWorkspaceFile(page, "notes.txt");
        await expect(panel.getByLabel(t("{0} 源代码", ["notes.txt"]), { exact: true })).toContainText("请人工验收");
        api.writeFile("index.html", "<!doctype html><h1>后台更新</h1>");
        api.writeFile("example.ts", "export const answer = 42;");
        await expect(panel.locator('[data-tree-id="example.ts"]')).toBeAttached();
        await expect(tabs.getByRole("tab", { name: "example.ts", exact: true })).toHaveCount(0);
        await expect(tabs.getByRole("tab", { name: "notes.txt", exact: true })).toHaveAttribute("aria-selected", "true");
        await openWorkspaceFile(page, "example.ts");
        await expect(panel.getByLabel(t("{0} 源代码", ["example.ts"]), { exact: true })).toContainText("answer = 42");
        await tabs.getByRole("tab", { name: "notes.txt", exact: true }).click();
        await expect(panel.getByLabel(t("{0} 源代码", ["notes.txt"]), { exact: true })).toContainText("请人工验收");
        await panel.getByLabel(t("添加工作区标签"), { exact: true }).first().click();
        await expect(panel.locator(".workspace-add-menu")).toBeVisible();
        await expect(panel.locator(".workspace-add-menu").getByRole("button", { name: t("成果"), exact: true })).toHaveCount(0);
        await page.keyboard.press("Escape");
        await expect(tabs.getByRole("tab", { name: "notes.txt", exact: true })).toHaveAttribute("aria-selected", "true");
        const close = panel.getByRole("button", { name: compact ? t("返回对话") : t("关闭工作区面板"), exact: true });
        await close.click();
        await expect(panel).toBeHidden();
        await expect(page.locator(".session-chat .deliverable-card")).toHaveCount(0);
        await expect(receipt).toHaveCount(1);
        await expect(receipt).toHaveAccessibleName([t("预览"), "Lester 介绍页", "index.html"].join(" · "));
        await page.screenshot({ path: testInfo.outputPath("file-in-reply.png") });
        await receipt.click();
        await expect(tabs.getByRole("tab", { name: "index.html", exact: true })).toHaveCount(1);
        await expect(page.frameLocator('iframe[title="index.html preview"]').getByRole("heading", { name: "后台更新" })).toBeVisible();
        await close.click();
        await expect(panel).toBeHidden();
        api.writeFile("later.txt", "后台写入不重新打开已关闭的面板");
        await expect(panel.locator('[data-tree-id="later.txt"]')).toBeAttached();
        await expect(panel).toBeHidden();
        const opener = page.getByRole("toolbar", { name: t("会话"), exact: true }).getByRole("button", { name: t("打开工作区面板"), exact: true });
        await opener.click();
        await expect(panel).toBeVisible();
        if (compact) {
          await page.keyboard.press("Escape");
          await expect(panel).toBeHidden();
          await expect(opener).toBeFocused();
          await opener.click();
        }
        await expect(tabs.getByRole("tab", { name: "index.html", exact: true })).toHaveAttribute("aria-selected", "true");
        await panel.getByRole("button", { name: t("让 Agent 修改此文件"), exact: true }).click();
        await expect(panel).toBeHidden();
        await expect(composer).toBeFocused();
        await expect(page.locator(".file-reference")).toContainText("index.html");
        expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
        expect(errors).toEqual([]);
        expect(api.unexpected).toEqual([]);
      } finally { await api.close(); }
    });
  });
}
