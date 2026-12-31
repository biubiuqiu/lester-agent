import { test as base, expect, type Page } from "@playwright/test";
import type { Conversation, Project } from "../src/lib/api";
import { WorkspaceApi, conversationId } from "./workspace-api";

type HistoryFixture = { api: WorkspaceApi; items: Conversation[]; projects: Project[] };
const test = base.extend<{ history: HistoryFixture }>({ history: async ({ context, page }, runFixture) => {
  const api = new WorkspaceApi(), errors: string[] = [];
  const main: Conversation = { id: conversationId, workspace_id: "fixture-workspace", created_by: "22222222-2222-4222-8222-222222222222", project_id: "product-project", agent_slug: "lester", agent_name: "Lester", model_deployment_id: "fixture-model", title: "整理季度报告", pinned: false, run_status: "idle", created_at: "2026-10-01T09:00:00Z", updated_at: "2026-10-17T09:00:00Z" };
  const items = [main, ...Array.from({ length: 24 }, (_, index) => ({ ...main, id: `33333333-3333-4333-8333-${String(index).padStart(12, "0")}`, project_id: index === 0 ? "product-project" : index === 23 ? "missing-project" : "fixture-project", title: index === 0 ? "检查发布前的页面细节" : index === 23 ? "未归属资料" : `历史记录 ${index}`, pinned: index === 22, updated_at: index === 0 ? "2026-10-18T08:00:00Z" : new Date(Date.UTC(2026, 9, 16, 10) - index * 3600000).toISOString() }))];
  const projects: Project[] = [{ id: "fixture-project", name: "个人项目", is_default: true, pinned: false, conversation_count: 22, created_at: main.created_at }, { id: "product-project", name: "Lester 官网", is_default: false, pinned: false, conversation_count: 2, created_at: main.created_at }];
  api.conversation = main;
  await api.install(context);
  await context.addCookies([{ name: "lester_access_token", value: "browser-test-access", url: "http://127.0.0.1:13020" }]);
  await context.route("**/api/v1/conversations", route => route.request().method() === "GET" ? route.fulfill({ json: { conversations: items } }) : route.fallback());
  await context.route("**/api/v1/projects", route => route.fulfill({ json: { projects } }));
  await context.route("**/api/v1/projects/product-project", route => {
    expect(route.request().method()).toBe("PATCH"); const body = route.request().postDataJSON();
    api.mutations.push({ path: "/api/v1/projects/product-project", body }); projects[1].name = body.name;
    return route.fulfill({ json: projects[1] });
  });
  await context.route(`**/api/v1/conversations/${conversationId}/organization`, route => {
    expect(route.request().method()).toBe("PATCH"); const body = route.request().postDataJSON();
    api.mutations.push({ path: `/api/v1/conversations/${conversationId}/organization`, body }); main.project_id = body.project_id;
    return route.fulfill({ json: main });
  });
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  try { await runFixture({ api, items, projects }); expect(errors).toEqual([]); expect(api.unexpected).toEqual([]); }
  finally { await api.close(); }
} });

async function openRecent(page: Page, mobile: boolean) {
  if (mobile) await page.getByRole("button", { name: "打开会话栏", exact: true }).click();
  const trigger = page.getByRole("button", { name: "最近会话", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "最近会话", exact: true });
  await expect(dialog.getByRole("searchbox", { name: "搜索会话或项目", exact: true })).toBeFocused();
  return { trigger, dialog };
}

test("recent conversations sort across projects, search both names and bound the initial list", async ({ page, history }, info) => {
  await page.goto("/app/new"); await expect(page).toHaveTitle(/Lester/);
  const input = page.getByRole("textbox", { name: "消息输入框", exact: true }); await input.fill("还没发出的目标");
  const { trigger, dialog } = await openRecent(page, info.project.name === "mobile");
  const rows = dialog.locator(".recent-conversation-row"), search = dialog.getByRole("searchbox");
  await expect(rows).toHaveCount(20); await expect(rows.first().locator("strong")).toHaveText("检查发布前的页面细节");
  await expect(rows.first().locator("small")).toHaveText("Lester 官网");
  await expect(rows.nth(1).locator("strong")).toHaveText("整理季度报告");
  await expect(dialog.getByRole("button", { name: "云端任务", exact: true })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("recent-conversations.png") });
  await dialog.getByRole("button", { name: "显示更多会话", exact: true }).click(); await expect(rows).toHaveCount(25);
  await expect(rows.nth(23)).toContainText("历史记录 22"); // A pinned old conversation stays in activity order.
  await search.fill("  lEsTeR  "); await expect(rows).toHaveCount(2);
  await expect(rows.locator("small")).toHaveText(["Lester 官网", "Lester 官网"]);
  await search.fill("季度"); await expect(rows).toHaveCount(1); await expect(rows).toContainText("整理季度报告");
  await dialog.getByRole("button", { name: "查看任务状态", exact: true }).click();
  await page.getByRole("button", { name: "返回最近会话", exact: true }).click();
  await expect(search).toHaveValue("季度");
  await expect(search).toBeFocused();
  await expect(rows).toHaveCount(1);
  await search.fill("未归属"); await expect(rows.locator("small")).toHaveText("项目不可用");
  await search.fill("没有这样的会话"); await expect(dialog.getByRole("status")).toHaveText("没有找到匹配的会话");
  await search.press("Escape"); await expect(search).toHaveValue(""); await expect(rows).toHaveCount(20);
  await search.press("ArrowDown"); await expect(search).toBeFocused();
  await expect(search).toHaveAttribute("aria-activedescendant", (await rows.first().getAttribute("id"))!);
  await search.press("Tab"); await expect(rows.first()).toBeFocused();
  await rows.first().press("ArrowUp"); await expect(search).toBeFocused();
  expect(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  await expect(input).toHaveText("还没发出的目标"); expect(history.api.mutations).toEqual([]);
});

test("the quick switcher works with the sidebar hidden and returns to the draft selection", async ({ page, history }, info) => {
  await page.goto("/app/new");
  if (info.project.name === "desktop") await page.getByRole("button", { name: "收起会话栏" }).click();
  const input = page.getByRole("textbox", { name: "消息输入框", exact: true });
  await input.fill("我的草稿");
  await input.press("Home");
  await input.press("Shift+ArrowRight");
  await input.press("Shift+ArrowRight");
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe("我的");
  await input.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "最近会话", exact: true });
  const search = dialog.getByRole("searchbox");
  await expect(search).toBeFocused();
  await search.fill("历史");
  await expect(dialog.locator("[data-candidate]")).toContainText("历史记录 1");
  await search.press("ArrowDown");
  await expect(dialog.locator("[data-candidate]")).toContainText("历史记录 2");
  await page.keyboard.insertText("记录 18");
  await expect(dialog.locator("[data-candidate]")).toContainText("历史记录 18");
  await search.press("Escape");
  await expect(search).toHaveValue("");
  await search.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(input).toBeFocused();
  await page.keyboard.insertText("原来");
  await expect(input).toHaveText("原来草稿");
  await expect(page.getByRole("button", { name: "最近会话", exact: true })).toBeHidden();
  expect(history.api.mutations).toEqual([]);
});

test("quick switch keeps the chosen result through live updates and ignores IME confirmation", async ({ page, history }) => {
  await page.goto("/app/new");
  const input = page.getByRole("textbox", { name: "消息输入框", exact: true });
  await input.fill("留在这个项目");
  await expect.poll(() => history.api.streamCount).toBe(1);
  await input.press("Meta+k");
  const dialog = page.getByRole("dialog", { name: "最近会话", exact: true });
  const search = dialog.getByRole("searchbox");
  await search.fill("Lester");
  const chosen = dialog.locator("[data-candidate]");
  await expect(chosen).toContainText("检查发布前的页面细节");
  await search.press("ArrowDown");
  await expect(chosen).toContainText("整理季度报告");
  await search.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(search).toBeFocused();
  history.api.finish();
  await expect(dialog.locator(".recent-conversation-row").first()).toContainText("整理季度报告");
  await expect(chosen).toContainText("整理季度报告");
  await search.press("Enter");
  await expect(page).toHaveURL(`/app/c/${conversationId}`);
  await expect(input).toHaveText("");
  expect(history.api.mutations).toEqual([]);
});

test("opening an existing conversation keeps project and conversation drafts without starting a task", async ({ page, history }, info) => {
  await page.goto("/app/new");
  const input = page.getByRole("textbox", { name: "消息输入框", exact: true }); await input.fill("新任务的未发送草稿");
  let panel = await openRecent(page, info.project.name === "mobile");
  await panel.dialog.getByRole("button", { name: /整理季度报告/ }).click();
  await expect(page).toHaveURL(`/app/c/${conversationId}`); await expect(input).toHaveText("");
  await input.fill("这个会话的未发送反馈");
  panel = await openRecent(page, info.project.name === "mobile");
  const current = panel.dialog.getByRole("button", { name: /整理季度报告/ });
  await expect(current).toHaveAttribute("aria-current", "page"); await expect(current).toContainText("Lester 官网");
  await current.click(); await expect(input).toHaveText("这个会话的未发送反馈");
  await page.goBack(); await expect(page).toHaveURL(/\/app\/new$/); await expect(input).toHaveText("新任务的未发送草稿");
  expect(history.api.mutations).toEqual([]);
});

test("project renames and conversation moves immediately update recent project labels", async ({ page, history }, info) => {
  await page.goto("/app/new");
  const input = page.getByRole("textbox", { name: "消息输入框", exact: true }); await input.fill("项目操作时保留草稿");
  if (info.project.name === "mobile") await page.getByRole("button", { name: "打开会话栏", exact: true }).click();
  await page.getByRole("button", { name: "项目 Lester 官网 的操作", exact: true }).press("Enter");
  await page.getByRole("menuitem", { name: "重命名项目", exact: true }).click();
  await page.getByRole("textbox", { name: "项目名称", exact: true }).fill("Lester 产品设计");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  let panel = await openRecent(page, false);
  await expect(panel.dialog.getByRole("button", { name: /整理季度报告/ }).locator("small")).toHaveText("Lester 产品设计");
  await page.keyboard.press("Escape");
  await expect(panel.dialog).toBeHidden();
  if (info.project.name === "desktop") {
    await page.locator(".rail-recent-list").getByRole("button", { name: "整理季度报告", exact: true }).hover();
  }
  await page.getByRole("button", { name: "会话 整理季度报告 的操作", exact: true }).click();
  await page.getByRole("combobox", { name: "移动会话 整理季度报告", exact: true }).selectOption("fixture-project");
  panel = await openRecent(page, false);
  await expect(panel.dialog.getByRole("button", { name: /整理季度报告/ }).locator("small")).toHaveText("个人项目");
  await page.keyboard.press("Escape"); await expect(input).toHaveText("项目操作时保留草稿");
  expect(history.api.mutations.map(item => item.path)).toEqual(["/api/v1/projects/product-project", `/api/v1/conversations/${conversationId}/organization`]);
});

test("sidebar run marks keep their size and stop moving when reduced motion is enabled", async ({ page, history }, info) => {
  history.items[0].run_status = "running";
  history.items[1].run_status = "cancelling";
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/app/new");
  if (info.project.name === "mobile") await page.getByRole("button", { name: "打开会话栏", exact: true }).click();
  const tree = page.getByRole("navigation", { name: "项目与会话" });
  const row = tree.getByRole("button", { name: "整理季度报告", exact: true });
  const running = row.locator(".conversation-run-mark");
  const stopping = tree.getByRole("button", { name: "检查发布前的页面细节", exact: true }).locator(".conversation-run-mark");
  await expect(running).toBeVisible();
  await expect(running).toHaveAccessibleName("正在工作");
  await expect(stopping).toBeVisible();
  await expect(stopping).toHaveAccessibleName("正在停止");
  // The mobile drawer translates on entry. Measure the mark's layout box
  // independently of subpixel rounding in the animated ancestor.
  const size = () => running.evaluate(node => [(node as HTMLElement).offsetWidth, (node as HTMLElement).offsetHeight]);
  const initial = await size();
  expect(initial).toEqual([20, 20]);
  const bars = running.locator(":scope > span");
  await expect(bars).toHaveCount(3);
  const motion = () => bars.evaluateAll(nodes => nodes.flatMap(node =>
    node.getAnimations().map(animation => animation.effect?.getTiming().delay)));
  await expect.poll(async () => new Set(await motion()).size).toBe(3);
  expect(await stopping.evaluate(node => node.getAnimations({ subtree: true }).length)).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(motion).toEqual([]);
  expect(await size()).toEqual(initial);
  const heights = await bars.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height));
  expect(Math.min(...heights)).toBeGreaterThan(0);
  expect(heights[1]).toBeGreaterThan(Math.max(heights[0], heights[2]));
  await expect(running).toHaveAccessibleName("正在工作");
  expect(history.api.mutations).toEqual([]);
});

test("existing workspace events update recent order and unread state without stealing search focus", async ({ page, history }, info) => {
  await page.goto("/app/new");
  const input = page.getByRole("textbox", { name: "消息输入框", exact: true }); await input.fill("运行更新时保留草稿");
  await expect.poll(() => history.api.streamCount).toBe(1);
  const { dialog } = await openRecent(page, info.project.name === "mobile");
  await expect(dialog.locator(".recent-conversation-row").first()).toContainText("检查发布前的页面细节");
  history.api.finish();
  const first = dialog.locator(".recent-conversation-row").first();
  await expect(first).toContainText("整理季度报告"); await expect(first.getByRole("status")).toHaveAttribute("aria-label", "有一个后台任务已完成");
  await expect(dialog.getByRole("searchbox")).toBeFocused(); await expect(input).toHaveText("运行更新时保留草稿");
  expect(history.api.streamCount).toBe(1); expect(history.api.mutations).toEqual([]);
});

test("empty recent history and an empty search remain distinct without creating conversations", async ({ page, history }, info) => {
  history.items.length = 0; history.api.conversation = null;
  await page.goto("/app/new");
  const { dialog } = await openRecent(page, info.project.name === "mobile");
  await expect(dialog.getByRole("status")).toHaveText("还没有会话，发送一个目标开始吧。");
  await dialog.getByRole("searchbox").fill("我的项目");
  await expect(dialog.getByRole("status")).toHaveText("没有找到匹配的会话");
  expect(history.api.mutations).toEqual([]);
});

test("the sidebar lists pinned chats first, then recent activity across collapsed projects", async ({ page, history }, info) => {
  await page.goto("/app/new");
  if (info.project.name === "mobile") await page.getByRole("button", { name: "打开会话栏", exact: true }).click();
  const tree = page.getByRole("navigation", { name: "项目与会话" });
  await expect(tree.getByRole("button", { name: "个人项目", exact: true })).toHaveAttribute("aria-expanded", "false");
  await expect(tree.getByRole("button", { name: "Lester 官网", exact: true })).toHaveAttribute("aria-expanded", "false");
  const flat = tree.locator(".rail-recent-list");
  const rows = flat.locator(".rail-conversation-link");
  // The older pin should not displace the twentieth most recent chat.
  await expect(rows).toHaveCount(21);
  await expect(rows.first()).toHaveAttribute("title", "历史记录 22");
  await expect(rows.nth(1)).toHaveAttribute("title", "检查发布前的页面细节");
  await expect(rows.nth(2)).toHaveAttribute("title", "整理季度报告");
  await expect(rows.nth(3)).toHaveAttribute("title", "历史记录 1");
  await expect(rows.last()).toHaveAttribute("title", "历史记录 18");
  const older = flat.getByRole("button", { name: "历史记录 21", exact: true });
  await expect(older).toHaveCount(0);
  await flat.getByRole("button", { name: "显示更多会话", exact: true }).click();
  await expect(older).toBeVisible();
  await expect(flat.getByRole("button", { name: "历史记录 22", exact: true })).toHaveCount(1);
  expect(history.api.mutations).toEqual([]);
});

test("project disclosure moves chats between the group and the flat list without duplicates", async ({ page, history }, info) => {
  await page.goto(`/app/c/${conversationId}`);
  if (info.project.name === "mobile") await page.getByRole("button", { name: "打开会话栏", exact: true }).click();
  const tree = page.getByRole("navigation", { name: "项目与会话" });
  expect(await tree.evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(await tree.evaluate(element => element.clientWidth));
  const disclosure = tree.getByRole("button", { name: "Lester 官网", exact: true });
  const current = tree.getByRole("button", { name: "整理季度报告", exact: true });
  const flat = tree.locator(".rail-recent-list");
  const flatCurrent = flat.getByRole("button", { name: "整理季度报告", exact: true });
  await expect(disclosure).toHaveAttribute("aria-expanded", "false");
  await expect(flatCurrent).toHaveAttribute("aria-current", "page");
  await disclosure.click();
  await expect(disclosure).toHaveAttribute("aria-expanded", "true");
  await expect(current).toHaveAttribute("aria-current", "page");
  await expect(flatCurrent).toHaveCount(0);
  await expect(flat.getByRole("button", { name: "检查发布前的页面细节", exact: true })).toHaveCount(0);
  await expect(flat.getByRole("button", { name: "历史记录 22", exact: true })).toBeVisible();
  await disclosure.click();
  await expect(disclosure).toHaveAttribute("aria-expanded", "false");
  await expect(flatCurrent).toHaveAttribute("aria-current", "page");
  const search = page.getByRole("textbox", { name: "搜索会话或项目", exact: true });
  await search.fill("季度");
  await expect(disclosure).toHaveAttribute("aria-expanded", "true");
  await expect(flatCurrent).toHaveCount(0);
  await expect(current).toBeVisible();
  await search.fill("lester");
  await expect(current).toBeVisible();
  await search.press("Escape");
  await expect(search).toHaveValue("");
  await expect(disclosure).toHaveAttribute("aria-expanded", "false");
  await expect(flatCurrent).toBeVisible();
  await disclosure.focus();
  await disclosure.press("Enter");
  await expect(disclosure).toHaveAttribute("aria-expanded", "true");
  await expect(flatCurrent).toHaveCount(0);
  await expect(current).toBeVisible();
  await expect(page).toHaveURL(`/app/c/${conversationId}`);
  expect(history.api.mutations).toEqual([]);
});

test("hiding extra projects restores their chats to recent activity and remembers open folders", async ({ page, history }, info) => {
  // Four earlier projects put Lester 官网 last, after the default project and these four.
  for (let i = 1; i <= 4; i++) {
    history.projects.push({
      ...history.projects[1], id: `extra-${i}`, name: `资料 ${i}`, conversation_count: 0, created_at: `2026-09-0${i}T09:00:00Z`,
    });
  }
  await page.goto("/app/new");
  if (info.project.name === "mobile") await page.getByRole("button", { name: "打开会话栏", exact: true }).click();
  const tree = page.getByRole("navigation", { name: "项目与会话" });
  const more = tree.getByRole("button", { name: "显示更多项目", exact: true });
  const last = tree.getByRole("button", { name: "Lester 官网", exact: true });
  const recentChat = tree.locator(".rail-recent-list").getByRole("button", { name: "整理季度报告", exact: true });
  const nestedChat = tree.getByRole("group").getByRole("button", { name: "整理季度报告", exact: true });
  await expect(last).toHaveCount(0);
  await expect(recentChat).toBeVisible();
  await more.click();
  await expect(tree.locator(".rail-project-link")).toHaveCount(6);
  await last.click();
  await expect(nestedChat).toBeVisible();
  await expect(recentChat).toHaveCount(0);

  await tree.getByRole("button", { name: "收起项目", exact: true }).click();
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(last).toHaveCount(0);
  await expect(recentChat).toBeVisible();
  await more.click();
  await expect(last).toHaveAttribute("aria-expanded", "true");
  await expect(nestedChat).toBeVisible();
  await expect(recentChat).toHaveCount(0);
  expect(history.api.mutations).toEqual([]);
});

test("long chat rows align with folders until nested and keep their size when actions appear", async ({ page, history }, info) => {
  const title = "周末书店活动准备清单和宣传海报的修改建议".repeat(3);
  history.items[0].title = title;
  history.projects.push({ ...history.projects[1], id: "empty", name: "旅途见闻", conversation_count: 0 });
  await page.goto("/app/new");
  if (info.project.name === "mobile") await page.getByRole("button", { name: "打开会话栏", exact: true }).click();
  const tree = page.getByRole("navigation", { name: "项目与会话" });
  const empty = tree.getByRole("button", { name: "旅途见闻", exact: true });
  await expect(empty).toHaveAttribute("aria-expanded", "false");
  await empty.click();
  await expect(tree.getByRole("button", { name: "开始第一个会话", exact: true })).toBeVisible();
  await empty.click();

  const row = tree.getByRole("button", { name: title, exact: true });
  await expect(row).toHaveAttribute("title", title);
  const position = () => row.evaluate(button => {
    const project = button.closest(".rail-project-tree")!.querySelector(".rail-project-link")!.closest(".astryx-side-nav-item")!;
    const bounds = button.closest(".astryx-side-nav-item")!.getBoundingClientRect();
    const folder = project.getBoundingClientRect();
    const sidebar = button.closest(".conversation-sidebar")!.getBoundingClientRect();
    return {
      inset: Math.round(bounds.left - folder.left),
      widthDelta: Math.round(bounds.width - folder.width),
      titleInset: Math.round(button.firstElementChild!.getBoundingClientRect().left - sidebar.left),
      height: Math.round(bounds.height),
    };
  });
  const initial = await position();
  expect(initial.inset).toBe(0);
  expect(initial.widthDelta).toBe(0);
  expect(initial.titleInset).toBeGreaterThanOrEqual(16);
  expect(initial.titleInset).toBeLessThanOrEqual(24);
  if (info.project.name === "desktop") await row.hover();
  else expect(initial.height).toBeGreaterThanOrEqual(44);
  const menu = tree.getByRole("button", { name: `会话 ${title} 的操作`, exact: true });
  await expect(menu).toHaveCSS("pointer-events", "auto");
  expect(await position()).toEqual(initial);
  await tree.getByRole("button", { name: "Lester 官网", exact: true }).click();
  await expect.poll(async () => (await position()).inset).toBeGreaterThan(0);
  expect(await tree.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0);
  expect(history.api.mutations).toEqual([]);
});

test("project naming keeps the draft on a repeated click and restores keyboard focus on cancel", async ({ page, history }, info) => {
  await page.goto("/app/new");
  if (info.project.name === "mobile") await page.getByRole("button", { name: "打开会话栏", exact: true }).click();
  const add = page.getByRole("button", { name: "新建项目", exact: true });
  const field = page.getByRole("textbox", { name: "项目名称", exact: true });
  await add.click();
  await field.fill("还没保存");
  await add.click();
  await expect(field).toHaveValue("还没保存");
  await expect(field).toBeFocused();
  await field.press("Escape");
  await expect(add).toBeFocused();
  const actions = page.getByRole("button", { name: "项目 Lester 官网 的操作", exact: true });
  await actions.press("Enter");
  await page.getByRole("menuitem", { name: "重命名项目", exact: true }).click();
  await expect(field).toHaveValue("Lester 官网");
  await field.press("Escape");
  await expect(actions).toBeFocused();
  expect(history.api.mutations).toEqual([]);
});

test("an older conversation remains reachable with only five recent siblings in the rail", async ({ page, history }, info) => {
  const active = history.items.find(item => item.id === conversationId)!;
  active.project_id = "fixture-project";
  active.updated_at = "2026-10-01T09:00:00Z";
  await page.goto(`/app/c/${conversationId}`);
  if (info.project.name === "mobile") await page.getByRole("button", { name: "打开会话栏", exact: true }).click();
  const rail = page.locator(".rail-project-tree");
  const flat = rail.locator(".rail-recent-list");
  await expect(flat.locator(".rail-conversation-link")).toHaveCount(22);
  await expect(flat.getByRole("button", { name: "整理季度报告", exact: true })).toHaveAttribute("aria-current", "page");
  await rail.getByRole("button", { name: "个人项目", exact: true }).click();
  const group = rail.getByRole("group").filter({ hasText: "整理季度报告" });
  const current = group.getByRole("button", { name: "整理季度报告", exact: true });
  const recentChat = flat.getByRole("button", { name: "历史记录 10", exact: true });
  const nestedChat = group.getByRole("button", { name: "历史记录 10", exact: true });
  await expect(current).toHaveAttribute("aria-current", "page");
  await expect(group.locator(".rail-conversation-link")).toHaveCount(6);
  await expect(recentChat).toBeVisible();
  await expect(nestedChat).toHaveCount(0);
  const disclosure = group.locator(".rail-history-toggle");
  const chevron = disclosure.locator('[data-action-icon="chevron-down"]');
  await expect(disclosure).toHaveAccessibleName("显示更多会话");
  await disclosure.click();
  await expect(disclosure).toHaveAttribute("aria-expanded", "true");
  await expect(chevron).toHaveCSS("rotate", "180deg");
  await expect(nestedChat).toBeVisible();
  await expect(recentChat).toHaveCount(0);
  await group.getByRole("button", { name: "收起历史会话", exact: true }).press("Enter");
  await expect(disclosure).toHaveAttribute("aria-expanded", "false");
  await expect(chevron).toHaveCSS("rotate", "none");
  await expect(group.locator(".rail-conversation-link")).toHaveCount(6);
  await expect(recentChat).toBeVisible();
  await expect(nestedChat).toHaveCount(0);
  await expect(current).toHaveAttribute("aria-current", "page");
});

test("switching chats keeps the same expanded history, collapsed folders and reading position", async ({ page, history }, info) => {
  history.items[0].project_id = "fixture-project";
  history.items[0].updated_at = "2026-10-15T23:10:00Z";
  await page.goto("/app/new");
  const reveal = async () => {
    if (info.project.name === "mobile") await page.getByRole("button", { name: "打开会话栏", exact: true }).click();
  };
  await reveal();
  const tree = page.locator(".project-tree-scroll");
  const group = tree.getByRole("button", { name: "Lester 官网", exact: true });
  await expect(group).toHaveAttribute("aria-expanded", "false");
  const personal = tree.getByRole("button", { name: "个人项目", exact: true });
  await personal.click();
  const chats = tree.getByRole("group").filter({ hasText: "历史记录 22" });
  await chats.getByRole("button", { name: "显示更多会话", exact: true }).click();
  const older = chats.getByRole("button", { name: "整理季度报告", exact: true });
  await older.evaluate(row => row.scrollIntoView({ block: "center" }));
  const top = () => tree.evaluate(node => node.scrollTop);
  await expect.poll(top).toBeGreaterThan(0);
  const position = await top();
  await older.click();
  await expect(page.locator(".session-chat .composer")).toBeVisible();
  await reveal();
  await expect(group).toHaveAttribute("aria-expanded", "false");
  await expect(personal).toHaveAttribute("aria-expanded", "true");
  await expect(chats.getByRole("button", { name: "收起历史会话", exact: true })).toBeAttached();
  await expect.poll(top).toBeCloseTo(position, -1);
  await expect(older).toBeInViewport();
  expect(history.api.mutations).toEqual([]);
});
