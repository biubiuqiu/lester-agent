import { test as base, expect, type Page } from "@playwright/test";
import { WorkspaceApi, conversationId, prompt } from "./workspace-api";
import type { RunInput } from "../src/lib/run-input";

const prefix = `/api/v1/conversations/${conversationId}/permissions/inputs`;
const test = base.extend<{ api: WorkspaceApi }>({ api: [async ({ context, page }, runFixture) => {
  const api = new WorkspaceApi(), errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error" && !/Failed to load resource:.*status of (401|503)\b/.test(message.text())) errors.push(message.text()); });
  await api.install(context);
  try { await runFixture(api); expect(api.unexpected).toEqual([]); expect(errors).toEqual([]); } finally { await api.close(); }
}, { auto: true }] });

function item(index: number, values: Partial<RunInput> = {}): RunInput {
  return { id: `99999999-9999-4999-8999-${String(index).padStart(12, "0")}`, after_run_id: "fixture-run", kind: "next", status: "queued", revision: 1, content: `排队任务 ${index}`, accepted_order: index, ...values };
}
async function start(page: Page, api: WorkspaceApi) {
  await page.goto("/app/new"); await expect(page).toHaveTitle(/Lester/);
  await page.getByLabel("邮箱", { exact: true }).fill("browser@example.test");
  await page.getByLabel("密码", { exact: true }).fill("fixture-password-123");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  const input = page.getByRole("textbox", { name: "消息输入框", exact: true });
  await input.fill(prompt); await input.press("Enter");
  await expect(page).toHaveURL(`/app/c/${conversationId}`);
  await expect.poll(() => api.streamCount).toBeGreaterThan(0);
  await expect(page.locator(".composer-motion-ghost")).toHaveCount(0);
  return input;
}

test("the queue shows one accepted item, discloses the rest and keeps keyboard cancellation nearby", async ({ context, page, api }, info) => {
  const items = [item(1), item(2, { content: "第二条很长的任务。".repeat(50), request: { id: "fixture-request", run_id: "fixture-run", kind: "next", content: "second", permission_mode: "full" } }), item(3)];
  let writes = 0;
  await context.route(`**${prefix}`, route => route.fulfill({ json: { inputs: items } }));
  await context.route(`**${prefix}/*/action`, route => {
    expect(route.request().postDataJSON()).toEqual({ action: "cancel" }); writes++;
    const accepted = items.find(value => route.request().url().includes(value.id))!;
    accepted.status = "cancelled"; accepted.revision++;
    return route.fulfill({ json: accepted });
  });
  const input = await start(page, api); await input.fill("不发送的聊天草稿");
  const queue = page.locator(".composer-queue-list"), rows = queue.locator(".composer-queue-item"), remainder = queue.locator(".queue-remainder");
  await expect(rows).toHaveCount(3); await expect(rows.nth(0)).toBeVisible(); await expect(rows.nth(1)).not.toBeVisible();
  await expect(remainder.locator(":scope > button")).toHaveText("另外 2 条");
  await expect(remainder.locator(":scope > button")).toHaveAttribute("aria-expanded", "false");
  await remainder.locator(":scope > button").click(); await expect(rows.nth(1)).toBeVisible();
  expect(await rows.evaluateAll(elements => elements.map(element => element.getAttribute("data-input-id")))).toEqual(items.map(value => value.id));
  const label = rows.first().locator(".queue-message-label");
  await expect(label).toBeVisible();
  expect(await label.evaluate(node => node.clientHeight >= parseFloat(getComputedStyle(node).fontSize))).toBeTruthy();
  const message = rows.nth(1).locator(".queue-message");
  await message.locator(":scope > button").click(); await expect(message.locator(".queue-permission")).toContainText("完全访问权限");
  expect(writes).toBe(0);
  const box = await page.locator(".compose-box").boundingBox(), bounds = await queue.boundingBox();
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(box!.y + 4);
  await expect(input).toBeInViewport(); await expect(page.getByRole("button", { name: "停止生成", exact: true })).toBeInViewport();
  await remainder.locator(":scope > button").click();
  await page.screenshot({ path: info.outputPath("queue-one-item-and-count.png") });
  const cancel = rows.first().getByRole("button", { name: "取消", exact: true });
  await cancel.focus(); await page.keyboard.press("Enter");
  await expect(rows).toHaveCount(2); await expect(rows.first().locator(".queue-message > button")).toBeFocused();
  await rows.first().getByRole("button", { name: "取消", exact: true }).focus(); await page.keyboard.press("Enter");
  await expect(rows).toHaveCount(1); await expect(queue.locator(".queue-remainder")).toHaveCount(0);
  await rows.first().getByRole("button", { name: "取消", exact: true }).focus(); await page.keyboard.press("Enter");
  await expect(queue).toHaveCount(0); await expect(input).toBeFocused(); await expect(input).toHaveText("不发送的聊天草稿");
  expect(writes).toBe(3);
});

test("a held item keeps its real place and status while other accepted inputs remain discoverable", async ({ context, page, api }) => {
  const items = [item(1, { status: "held", content: "暂停中的第一项" }), item(2, { kind: "adjust", status: "pending", content: "当前任务的补充" }), item(3, { request: { id: "fixture-request", run_id: "fixture-run", kind: "next", content: "", attachment_ids: ["fixture-attachment"] }, content: "" })];
  let writes = 0;
  await context.route(`**${prefix}`, route => { if (route.request().method() !== "GET") writes++; return route.fulfill({ json: { inputs: items } }); });
  const input = await start(page, api); await input.fill("范围检查时的草稿");
  const queue = page.locator(".composer-queue-list"), rows = queue.locator(".composer-queue-item");
  await expect(rows.first()).toContainText("暂停中的第一项"); await expect(rows.first()).toContainText("已暂停，等待处理");
  await expect(rows.first().getByRole("button", { name: "继续排队", exact: true })).toBeDisabled();
  await queue.locator(".queue-remainder > button").click();
  await expect(rows.nth(1)).toContainText("等待加入当前任务"); await expect(rows.nth(2)).toContainText("1 个附件");
  await expect(rows.nth(2)).toContainText("等待下一任务");
  await expect(rows.first()).not.toContainText("等待下一任务");
  await expect(input).toHaveText("范围检查时的草稿"); expect(writes).toBe(0);
});

test("an uncertain cancellation reads its receipt once and does not steal a moved draft focus", async ({ context, page, api }) => {
  const accepted = item(1); let writes = 0, inspected = 0, release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  await context.route(`**${prefix}`, route => route.fulfill({ json: { inputs: [{ ...accepted, status: "queued", revision: 1 }] } }));
  await context.route(`**${prefix}/${accepted.id}/action`, async route => { writes++; await ready; return route.fulfill({ status: 503, json: { error: "fixture response lost" } }); });
  await context.route(`**${prefix}/${accepted.id}`, route => { inspected++; return route.fulfill({ json: { ...accepted, status: "cancelled", revision: 2 } }); });
  try {
    const input = await start(page, api), cancel = page.locator(".composer-queue").getByRole("button", { name: "取消", exact: true });
    await cancel.focus(); await page.keyboard.press("Enter"); await expect(cancel).toBeDisabled();
    await input.focus(); await input.fill("等待取消时继续写的内容");
    release();
    await expect(page.locator(".composer-queue-list")).toHaveCount(0); await expect(input).toBeFocused();
    await expect(input).toHaveText("等待取消时继续写的内容"); expect(writes).toBe(1); expect(inspected).toBe(1);
  } finally { release(); }
});

function queuedText(index: number, content: string) {
  const entry = item(index, { content });
  entry.request = { id: entry.id, run_id: entry.after_run_id, kind: "next", content, permission_mode: "full" };
  return entry;
}

test("recall reads the full request and merges a confirmed cancellation into the latest draft exactly once", async ({ context, page, api }) => {
  const entry = queuedText(1, "整理原文".repeat(505) + "最后一句也要保留");
  const summary = { ...entry, request: undefined, content: entry.content.slice(0, 2000) };
  let writes = 0, reads = 0, release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await context.route(`**${prefix}`, route => route.fulfill({ json: { inputs: [summary] } }));
  await context.route(`**${prefix}/${entry.id}`, route => {
    reads++;
    return route.fulfill({ json: writes ? { ...entry, status: "cancelled", revision: 2 } : entry });
  });
  await context.route(`**${prefix}/${entry.id}/action`, async route => {
    expect(route.request().postDataJSON()).toEqual({ action: "cancel" });
    writes++;
    await gate;
    return route.fulfill({ status: 503, json: { error: "lost receipt" } });
  });
  try {
    const input = await start(page, api);
    const row = page.locator(".composer-queue-item");
    await row.locator(".queue-message > button").click();
    await expect(row).toContainText("最后一句也要保留");
    expect(writes).toBe(0);
    const recall = row.getByRole("button", { name: "撤回到草稿", exact: true });
    await recall.focus();
    await page.keyboard.press("Enter");
    await expect(recall).toBeDisabled();
    await expect(row.getByRole("button", { name: "取消", exact: true })).toBeDisabled();
    await input.fill("撤回期间刚写的内容");
    await page.locator('.composer input[type="file"]').setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("notes") });
    await expect(input).toHaveText("撤回期间刚写的内容");
    release();
    await expect(row).toHaveCount(0);
    await expect(input).toHaveText("撤回期间刚写的内容\n\n" + entry.content);
    await expect(page.locator(".pending-attachments")).toContainText("notes.txt");
    expect(writes).toBe(1);
    expect(reads).toBe(2);
    expect(api.mutations.filter(value => value.path.endsWith("/messages"))).toHaveLength(1);
  } finally { release(); }
});

test("recall is not offered when a draft would lose materials", async ({ context, page, api }) => {
  const entries = [queuedText(1, "附表"), queuedText(2, "引用技能"), queuedText(3, "引用资料")];
  entries[0].request!.attachment_ids = ["attachment"];
  entries[1].request!.references = [{ type: "skill", id: "skill" }];
  entries[2].request!.context_ids = ["context"];
  await context.route(`**${prefix}`, route => route.fulfill({ json: { inputs: entries } }));
  await start(page, api);
  await page.locator(".queue-remainder > button").click();
  const queue = page.locator(".composer-queue-list");
  await expect(queue.getByRole("button", { name: "取消", exact: true })).toHaveCount(3);
  await expect(queue.getByRole("button", { name: "撤回到草稿", exact: true })).toHaveCount(0);
});

test("a mismatched cancellation cannot restore text and checking a raced start only reads", async ({ context, page, api }) => {
  const entry = queuedText(1, "即将开始");
  let writes = 0, reads = 0;
  await context.route(`**${prefix}`, route => route.fulfill({ json: { inputs: [entry] } }));
  await context.route(`**${prefix}/${entry.id}/action`, route => {
    writes++;
    return route.fulfill({ json: { ...queuedText(2, "另一项"), status: "cancelled", revision: 2 } });
  });
  await context.route(`**${prefix}/${entry.id}`, route => {
    reads++;
    return route.fulfill({ json: { ...entry, status: "started", revision: 2 } });
  });
  const input = await start(page, api);
  await input.fill("草稿不能被覆盖");
  await page.getByRole("button", { name: "撤回到草稿", exact: true }).click();
  const notice = page.locator(".queue-error");
  await expect(notice).toContainText("操作结果未确认");
  await expect(input).toHaveText("草稿不能被覆盖");
  await notice.getByRole("button", { name: "检查状态" }).click();
  await expect(notice).toContainText("下一任务已开始");
  await expect(page.locator(".composer-queue-item")).toHaveCount(0);
  await expect(input).toHaveText("草稿不能被覆盖");
  expect(writes).toBe(1);
  expect(reads).toBe(1);
});
