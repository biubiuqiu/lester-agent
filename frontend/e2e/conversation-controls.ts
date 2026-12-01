import { expect, type Page } from "@playwright/test";

export async function openConversationRecords(page: Page) {
  const records = page.getByRole("button", { name: "执行详情", exact: true });
  await expect(records).toBeVisible();
  if (await records.getAttribute("aria-expanded") !== "true") await records.click();
}

export async function openConversationOptions(page: Page) {
  const menu = page.getByRole("button", { name: "更多会话选项", exact: true });
  if (await menu.getAttribute("aria-expanded") !== "true") await menu.click();
}
