import { test as base, expect, type Page } from "@playwright/test";
import { WorkspaceApi, conversationId, prompt } from "./workspace-api";

const test = base.extend<{ api: WorkspaceApi }>({
  api: async ({ context }, runFixture) => {
    const api = new WorkspaceApi();
    await api.install(context);
    try { await runFixture(api); expect(api.unexpected).toEqual([]); }
    finally { await api.close(); }
  },
});

async function checkComposerFocus(page: Page) {
  const composer = page.locator(".session-chat").getByRole("textbox", { name: "消息输入框", exact: true });
  await expect(composer).toBeEditable();
  if (test.info().project.use.hasTouch) await expect(composer).not.toBeFocused();
  else await expect(composer).toBeFocused();
}

async function home(page: Page) {
  await page.goto("/app/new");
  await page.getByLabel("邮箱", { exact: true }).fill("browser@example.test");
  await page.getByLabel("密码", { exact: true }).fill("fixture-password-123");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "消息输入框", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "消息输入框", exact: true }).fill(prompt);
}

test("first send preserves the draft until accepted, then opens the persisted conversation", async ({page, api}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  let resumeProjects!: () => void;
  const projectsReady = new Promise<void>(resolve => { resumeProjects = resolve; });
  let release!: () => void;
  api.waitForCreate = new Promise(resolve => { release = resolve; });
  try {
    await home(page);
    const draft = page.getByRole("textbox", { name: "消息输入框", exact: true });
    await draft.press("Enter");
    const send = page.getByRole("button", { name: "发送消息", exact: true });
    await expect(send).toBeDisabled();
    await expect(send).toHaveAttribute("aria-busy", "true");
    await expect(send.locator(".activity-mark > span")).toHaveCount(3);
    await expect(draft).toHaveText(prompt);
    await expect.poll(() => page.locator(".new-chat-composer").evaluate(form => {
      const home = form.closest(".new-chat-home")!.getBoundingClientRect();
      return Math.abs(home.bottom - form.getBoundingClientRect().bottom - 20);
    })).toBeLessThan(2);
    await page.route("**/api/v1/projects", async route => {
      await projectsReady;
      await route.fallback();
    });
    release();
    await expect(page).toHaveURL(`/app/c/${conversationId}`);
    await expect(page.locator('.conversation-list[aria-busy="true"] .project-tree-rail')).toHaveCount(1);
    await expect(page.locator(".rail-pending")).toHaveCount(0);
    const bridge = page.locator(".launch-dock");
    await expect(bridge).toBeVisible();
    await expect(bridge).toHaveAttribute("aria-hidden", "true");
    await expect(bridge).not.toContainText(prompt);
    const waitingBounds = await bridge.boundingBox();
    expect(waitingBounds!.width).toBeGreaterThan(250);
    await expect(page.locator(".workspace-loading .lester-writing")).toHaveCount(0);
    await expect(draft).toHaveCount(0);
    resumeProjects();
    await expect(page.locator(".session-chat")).toContainText(prompt);
    await expect(bridge).toHaveCount(0);
    const composerBounds = await page.locator(".session-chat .astryx-chat-composer").boundingBox();
    expect(Math.abs(waitingBounds!.x - composerBounds!.x)).toBeLessThan(2);
    expect(Math.abs(waitingBounds!.width - composerBounds!.width)).toBeLessThan(2);
    await expect(page.locator(".session-chat-content")).toHaveCSS("animation-name", "none");
    await expect(page.locator(".session-chat .composer")).toHaveCSS("animation-name", "none");
    await expect(page.locator(".chat-message.user")).toHaveCSS("animation-name", "message-arrival");
    await expect(page.locator(".session-first-output .activity-mark")).toHaveCSS("animation-name", "activity-appear");
    await expect(draft).toHaveText("");
    expect(api.mutations.filter(item => item.path.endsWith("/messages"))).toHaveLength(1);
    await page.goBack();
    await expect(page).toHaveURL("/app/new");
    await expect(page.locator(".new-chat-composer [contenteditable]")).toHaveText("");
    await expect(page.locator(".session-chat")).toHaveCount(0);
    await expect(page.locator("[data-chat-launch]")).toHaveCount(0);
    await page.goForward();
    await expect(page.locator(".chat-message.user")).toContainText(prompt);
    await expect(page.locator("[data-chat-launch]")).toHaveCount(0);
    await expect(page.locator(".chat-message.user")).not.toHaveCSS("animation-name", "message-arrival");
    expect(api.mutations.filter(item => item.path.endsWith("/messages"))).toHaveLength(1);
  } finally { release(); resumeProjects(); }
});
test("failed creation returns focus to the unsent draft", async ({page, api}) => {
  api.failCreate = true;
  await home(page);
  const draft = page.getByRole("textbox", {name: "消息输入框", exact: true});
  await draft.press("Enter");
  await expect(page.locator(".new-chat-composer").getByRole("alert")).toContainText("失败");
  await expect(draft).toBeFocused();
  await expect(page.locator("[data-chat-launch], .launch-dock")).toHaveCount(0);
  await expect(draft).toHaveText(prompt);
  expect(api.mutations.filter(item => item.path.endsWith("/messages"))).toHaveLength(0);
});

test("reduced motion skips travel and snapshots while preserving the first task", async ({ page, api }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let release!: () => void;
  api.waitForCreate = new Promise(resolve => { release = resolve; });
  try {
    await home(page);
    await page.getByRole("textbox", { name: "消息输入框", exact: true }).press("Enter");
    const form = page.locator(".new-chat-composer");
    await expect(form).toHaveAttribute("aria-busy", "true");
    await expect(form).toHaveCSS("transform", "none");
    expect(await page.locator(".new-chat-composer .compose-box").evaluate(element => element.getAnimations().length)).toBe(0);
    release();
    await expect(page).toHaveURL(`/app/c/${conversationId}`);
    await checkComposerFocus(page);
    await expect(page.locator(".chat-message.user")).toHaveCSS("animation-name", "none");
    await expect(page.locator(".session-first-output .activity-mark")).toHaveCSS("animation-name", "none");
    await expect(page.locator(".composer-motion-ghost")).toHaveCount(0);
    expect(await page.locator(".session-chat .astryx-chat-composer").evaluate(element => element.getAnimations().length)).toBe(0);
    expect(api.mutations.filter(item => item.path.endsWith("/messages"))).toHaveLength(1);
  } finally { release(); }
});

test("an unavailable animation engine cannot misreport or repeat a confirmed send", async ({ page, api }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await home(page);
  await page.evaluate(() => { Element.prototype.animate = () => { throw new Error("Fixture: animation unavailable"); }; });
  await page.getByRole("textbox", { name: "消息输入框", exact: true }).press("Enter");
  await expect(page).toHaveURL(`/app/c/${conversationId}`);
  await expect(page.locator(".session-chat")).toContainText(prompt);
  await checkComposerFocus(page);
  await expect(page.locator(".composer-motion-ghost")).toHaveCount(0);
  await expect(page.locator(".compose-error")).toHaveCount(0);
  expect(api.mutations.filter(item => item.path.endsWith("/messages"))).toHaveLength(1);
  expect(errors).toEqual([]);
});
