import { test, expect } from "@playwright/test";
import { WorkspaceApi, conversationId } from "./workspace-api";
import { closeSettings, openSettings, selectModels } from "./settings-actions";
import { openWorkspaceFile } from "./workspace-actions";

test("settings navigation remains compact and reachable on narrow screens", async ({ page, context }, info) => {
  const api = new WorkspaceApi(); await api.install(context);
  await context.addCookies([{ name: "lester_access_token", value: "browser-test-access", url: "http://127.0.0.1:13020" }]);
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  try {
    if (info.project.name === "mobile") await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/app/settings/profile");
    await expect(page.getByRole("heading", { name: "个人资料与账号", exact: true })).toBeVisible();
    const profile = page.locator(".profile-settings");
    await expect(profile).toContainText("浏览器测试");
    await expect(profile).toContainText("browser@example.test");
    await expect(profile.getByLabel("称呼", { exact: true })).toHaveCount(0);
    await profile.getByRole("button", { name: "编辑", exact: true }).click();
    const email = page.getByLabel("账号邮箱", { exact: true });
    await expect(email).toHaveValue("browser@example.test");
    await expect(email).toHaveJSProperty("readOnly", true);
    await expect(email).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    const fields = page.locator(".profile-settings .astryx-text-input");
    await expect(fields).toHaveCount(2);
    for (const field of await fields.all()) {
      // During the editor's slide-in, fractional translations can round a 44px box down.
      await expect.poll(() => field.evaluate((wrapper, mobile) => {
        const frame = wrapper.getBoundingClientRect();
        const input = wrapper.querySelector("input")!.getBoundingClientRect();
        return { tallEnough: !mobile || frame.height >= 44, contained: input.top >= frame.top && input.bottom <= frame.bottom };
      }, info.project.name === "mobile")).toEqual({ tallEnough: true, contained: true });
    }
    await profile.getByRole("button", { name: "取消", exact: true }).click();
    await expect(profile.getByRole("button", { name: "编辑", exact: true })).toBeFocused();
    const navigation = page.locator(".settings-sidebar nav");
    for (const [label, route] of [["模型", "models"], ["Computer", "sandbox"], ["Skill 广场", "skills"], ["个人资料", "profile"]]) {
      await navigation.getByRole("button", { name: label, exact: true }).click();
      await expect(page).toHaveURL(`/app/settings/${route}`);
      await expect(navigation.getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-current", "page");
      if (info.project.name === "mobile") {
        await expect.poll(async () => (await page.locator(".settings-sidebar").boundingBox())!.height).toBeLessThan(130);
        await expect.poll(async () => { const b = (await navigation.getByRole("button", { name: label, exact: true }).boundingBox())!; return b.x >= 0 && b.x + b.width <= 321; }).toBe(true);
      }
    }
    await page.getByRole("button", { name: "新手引导", exact: true }).click();
    await expect(page.locator(".guide-dialog")).toBeVisible();
    await page.getByRole("button", { name: "关闭新手引导", exact: true }).click();
    await expect(page.locator(".guide-dialog")).toHaveCount(0);
    await page.screenshot({ path: info.outputPath("settings-navigation.png") });
    await page.getByRole("button", { name: "返回工作区", exact: true }).click();
    await expect(page).toHaveURL("/app");
    expect(errors).toEqual([]); expect(api.unexpected).toEqual([]);
  } finally { await context.close(); await api.close(); }
});

test("skill loading and failed reads do not masquerade as an empty catalogue", async ({ page, context }, info) => {
  const api = new WorkspaceApi(); await api.install(context);
  await context.addCookies([{ name: "lester_access_token", value: "browser-test-access", url: "http://127.0.0.1:13020" }]);
  let release!: () => void; const waiting = new Promise<void>(resolve => { release = resolve; }); let reads = 0;
  await context.route("**/api/v1/skills", async route => {
    reads++;
    if (reads === 1) { await waiting; return route.fulfill({ status: 503, json: { error: "测试服务暂时不可用" } }); }
    return route.fulfill({ json: { skills: [] } });
  });
  try {
    await page.goto("/app/settings/skills");
    await expect(page.getByRole("status")).toHaveText("正在加载 Skill");
    await expect(page.locator(".skill-market-empty")).toHaveCount(0);
    release();
    await expect(page.locator(".settings-main").getByRole("alert")).toContainText("测试服务暂时不可用");
    await expect(page.locator(".skill-market-empty")).toHaveCount(0);
    await page.getByRole("button", { name: "重试", exact: true }).click();
    await expect(page.getByRole("heading", { name: "还没有可用的 Skill", exact: true })).toBeVisible();
    await expect(page.locator(".settings-main").getByRole("alert")).toHaveCount(0);
    expect(reads).toBe(2);
    await page.screenshot({ path: info.outputPath("skills-empty.png") });
    expect(api.unexpected).toEqual([]);
  } finally { release(); await context.close(); await api.close(); }
});

test("password mismatch returns to confirmation and clears on correction without submitting", async ({ page, context }) => {
  const api = new WorkspaceApi(); await api.install(context);
  await context.addCookies([{ name: "lester_access_token", value: "browser-test-access", url: "http://127.0.0.1:13020" }]);
  let writes = 0;
  await context.route("**/api/v1/me/password", route => { writes++; return route.fulfill({ json: {} }); });
  try {
    await page.goto("/app/settings/profile");
    const form = page.locator(".account-password-form");
    const change = page.getByRole("button", { name: "修改密码", exact: true });
    await expect(form).toHaveCount(0);
    await change.click();
    await form.getByLabel("当前密码", { exact: true }).fill("fixture-current");
    await form.getByLabel("新密码", { exact: true }).fill("fixture-replacement");
    const confirmation = form.getByLabel("确认新密码", { exact: true });
    await confirmation.fill("fixture-mismatch");
    await form.getByRole("button", { name: "保存密码", exact: true }).click();
    await expect(confirmation).toBeFocused();
    await expect(form.getByRole("alert")).toContainText("两次输入的密码不一致");
    await confirmation.fill("fixture-replacement");
    await expect(form.getByRole("alert")).toHaveCount(0);
    await form.getByRole("button", { name: "取消", exact: true }).click();
    await expect(change).toBeFocused();
    await change.click();
    await expect(form.getByLabel("当前密码", { exact: true })).toHaveValue("");
    await expect(confirmation).toHaveValue("");
    expect(writes).toBe(0);
    expect(api.unexpected).toEqual([]);
  } finally { await context.close(); await api.close(); }
});

test("a failed profile read recovers in place without writing account data", async ({ page, context }) => {
  const api = new WorkspaceApi(); await api.install(context);
  await context.addCookies([{ name: "lester_access_token", value: "browser-test-access", url: "http://127.0.0.1:13020" }]);
  let unavailable = true;
  const requests: string[] = [];
  await context.route("**/api/v1/me", route => {
    requests.push(route.request().method());
    return unavailable ? route.fulfill({ status: 503, json: { error: "账户读取失败，请刷新重试" } }) : route.fallback();
  });
  try {
    await page.goto("/app/settings/profile");
    const failure = page.getByRole("alert").filter({ hasText: "账户读取失败" });
    const name = page.getByLabel("称呼", { exact: true });
    await expect(failure).toBeVisible();
    const edit = page.locator(".profile-settings").getByRole("button", { name: "编辑", exact: true });
    await expect(edit).toBeDisabled();
    await expect(name).toHaveCount(0);
    unavailable = false;
    await page.locator(".settings-main").getByRole("button", { name: "重试", exact: true }).click();
    await edit.click();
    await expect(name).toHaveValue("浏览器测试");
    await expect(name).toBeEnabled();
    await expect(failure).toHaveCount(0);
    await expect(page.getByRole("button", { name: "保存资料", exact: true })).toBeDisabled();
    expect(requests.length).toBeGreaterThanOrEqual(2);
    expect(requests.every(method => method === "GET")).toBe(true);
    expect(api.unexpected).toEqual([]);
  } finally { await context.close(); await api.close(); }
});

test("the settings dialog retains profile drafts across sections and cancel restores the saved identity", async ({ page, context }) => {
  const api = new WorkspaceApi(); await api.install(context);
  await context.addCookies([{ name: "lester_access_token", value: "browser-test-access", url: "http://127.0.0.1:13020" }]);
  const writes: unknown[] = [];
  await context.route("**/api/v1/me", route => {
    if (route.request().method() !== "PATCH") return route.fallback();
    writes.push(route.request().postDataJSON());
    return route.fulfill({ json: { user_id: "22222222-2222-4222-8222-222222222222", workspace_id: "fixture-workspace",
      email: "browser@example.test", display_name: "新称呼", avatar_key: "forest", role: "member", email_verified: true, has_password: true } });
  });
  try {
    await page.goto("/app/new");
    await expect(page.getByRole("textbox", { name: "消息输入框", exact: true })).toBeVisible();
    await openSettings(page);
    const dialog = page.locator(".account-settings-dialog");
    const profile = dialog.locator(".profile-settings");
    const edit = profile.getByRole("button", { name: "编辑", exact: true });
    const name = profile.getByLabel("称呼", { exact: true });
    await edit.click();
    await name.fill("未保存的称呼");
    const nav = dialog.locator("nav");
    const frame = dialog.locator(".account-settings-frame");
    const visiblePanel = dialog.locator(".account-settings-content:not([hidden])");
    await expect(frame).not.toHaveAttribute("data-direction");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await nav.getByRole("button", { name: "模型", exact: true }).click();
    await expect(profile).toBeHidden();
    await expect(frame).toHaveAttribute("data-direction", "forward");
    await expect(visiblePanel).toHaveCSS("animation-name", "none");
    await expect(visiblePanel.locator(".settings-heading h1")).toHaveCSS("animation-name", "settings-arrive");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await nav.getByRole("button", { name: "个人资料", exact: true }).press("Enter");
    await expect(frame).toHaveAttribute("data-direction", "backward");
    await expect(visiblePanel.locator(".settings-heading h1")).toHaveCSS("animation-name", "none");
    await expect(name).toHaveValue("未保存的称呼");
    await profile.getByRole("button", { name: "取消", exact: true }).click();
    await expect(profile).toContainText("浏览器测试");
    await edit.click();
    await expect(name).toHaveValue("浏览器测试");
    expect(writes).toHaveLength(0);
    await name.fill("新称呼");
    await profile.getByRole("button", { name: "保存资料", exact: true }).click();
    await expect(profile).toContainText("新称呼");
    await expect(edit).toBeVisible();
    expect(writes).toEqual([{ display_name: "新称呼", avatar_key: "forest", use_default_avatar: false }]);
    expect(api.unexpected).toEqual([]);
  } finally { await context.close(); await api.close(); }
});

test("the account dialog exposes every section and keyboard navigation never submits a change", async ({ page, context }, info) => {
  const api = new WorkspaceApi(); await api.install(context);
  await context.addCookies([{ name: "lester_access_token", value: "browser-test-access", url: "http://127.0.0.1:13020" }]);
  const mobile = info.project.name === "mobile";
  try {
    if (mobile) await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/app/new");
    await expect(page.getByRole("textbox", { name: "消息输入框", exact: true })).toBeVisible();
    await openSettings(page);
    const dialog = page.getByRole("dialog", { name: "设置", exact: true });
    const nav = dialog.getByRole("navigation");
    const section = (name: string) => nav.getByRole("button", { name, exact: true });
    await expect(nav.getByRole("button")).toHaveCount(7);
    const icons = nav.locator('svg[data-glyph-appearance="navigation"][aria-hidden="true"]');
    await expect(icons).toHaveCount(7);
    await expect.poll(() => icons.evaluateAll(nodes => nodes.map(svg => {
      const box = svg.getBoundingClientRect();
      return [box.width, box.height];
    }))).toEqual(Array(7).fill(mobile ? [0, 0] : [20, 20]));
    for (const label of ["个人资料", "记忆", "模型", "应用连接", "Computer", "Skill 广场", "自动任务"]) {
      const text = section(label).getByText(label, { exact: true });
      await expect(text).toBeVisible();
      if (mobile) {
        const offset = await text.evaluate(node => {
          const tab = node.closest("button")!.getBoundingClientRect();
          const title = node.getBoundingClientRect();
          return Math.abs((title.left - tab.left) - (tab.right - title.right));
        });
        expect(offset).toBeLessThan(3);
      }
    }
    await section("个人资料").press(mobile ? "ArrowRight" : "ArrowDown");
    await expect(section("记忆")).toBeFocused();
    await expect(section("个人资料")).toHaveAttribute("aria-current", "page");
    await page.keyboard.press("End");
    await expect(section("自动任务")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(section("个人资料")).toBeFocused();
    await section("Computer").click();
    const panel = dialog.getByRole("region", { name: "Computer", exact: true });
    const defaults = panel.getByRole("button", { name: "Docker 默认配置", exact: true });
    await expect(defaults).toHaveAttribute("aria-expanded", "false");
    await defaults.click();
    await expect(panel.getByText("实际网络和资源限制由部署配置决定。")).toBeVisible();
    await expect(section("Computer")).toBeInViewport({ ratio: 0.99 });
    expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await expect(dialog.locator(".account-settings-bar button")).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    expect(api.mutations).toEqual([]);
    expect(api.unexpected).toEqual([]);
  } finally { await context.close(); await api.close(); }
});

test("provider avatar import respects profile drafts and releases the editor on failure", async ({ page, context }) => {
  const api = new WorkspaceApi(); await api.install(context);
  await context.addCookies([{ name: "lester_access_token", value: "browser-test-access", url: "http://127.0.0.1:13020" }]);
  await context.route("**/api/v1/me/identities", route => route.fulfill({
    json: { identities: [{ provider: "github", email: "browser@example.test", has_avatar: true }] },
  }));
  let release!: () => void;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  let imports = 0;
  await context.route("**/api/v1/me/avatar/github", async route => {
    imports++;
    await waiting;
    return route.fulfill({ status: 503, json: { error: "头像读取失败，请重试。" } });
  });
  try {
    await page.goto("/app/settings/profile");
    const profile = page.locator(".profile-settings");
    await profile.getByRole("button", { name: "编辑", exact: true }).click();
    const name = profile.getByLabel("称呼", { exact: true });
    const usePhoto = page.getByRole("button", { name: "使用其头像", exact: true });
    const forest = profile.getByRole("radio", { name: "森林", exact: true });
    const ocean = profile.getByRole("radio", { name: "海洋", exact: true });
    await forest.press("ArrowRight");
    await expect(ocean).toBeChecked();
    await expect(usePhoto).toBeDisabled();
    await ocean.press("ArrowLeft");
    await expect(forest).toBeChecked();
    await usePhoto.click();
    await expect(name).toBeDisabled();
    await expect(usePhoto).toBeDisabled();
    release();
    await expect(page.locator(".account-security").getByRole("alert")).toContainText("头像读取失败");
    await expect(page.getByText("已使用第三方头像。")).toHaveCount(0);
    await expect(name).toBeEnabled();
    await expect(usePhoto).toBeEnabled();
    await name.fill("新的称呼");
    await expect(usePhoto).toBeDisabled();
    expect(imports).toBe(1);
    expect(api.unexpected).toEqual([]);
  } finally { release(); await context.close(); await api.close(); }
});

test("narrowing the window keeps settings interactive above the selected file", async ({ context, page }) => {
  const api = new WorkspaceApi();
  const now = new Date().toISOString();
  api.conversation = {
    id: conversationId, project_id: "fixture-project", workspace_id: "fixture-workspace",
    created_by: "22222222-2222-4222-8222-222222222222", agent_slug: "lester", agent_name: "Lester",
    model_deployment_id: "fixture-model", title: "活动计划", pinned: false, run_status: "completed",
    created_at: now, updated_at: now,
  };
  api.files = [{ path: "notes.txt", name: "notes.txt", is_dir: false, size: 10, modified_at: now }];
  await api.install(context);
  try {
    await context.addCookies([{ name: "lester_access_token", value: "browser-test-access", url: "http://127.0.0.1:13020" }]);
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`/app/c/${conversationId}`);
    await openWorkspaceFile(page, "notes.txt");
    await openSettings(page);
    await page.setViewportSize({ width: 390, height: 844 });
    const panel = page.locator("#conversation-workspace-panel");
    await expect(panel).toBeHidden();
    await selectModels(page, "模型");
    await closeSettings(page, "关闭");
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("tab", { name: "notes.txt", exact: true })).toHaveAttribute("aria-selected", "true");
    await expect.poll(() => panel.evaluate(element => element.matches(":modal"))).toBe(true);
  } finally { await api.close(); }
});
