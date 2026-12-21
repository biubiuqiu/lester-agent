import { expect, type Page } from "@playwright/test";

export async function openSettings(page: Page) {
  const account = page.locator(".user-menu-trigger");
  if (!await account.isVisible()) await page.getByRole("button", { name: "打开会话栏", exact: true }).click();
  await account.click();
  await page.getByRole("menuitem", { name: "设置", exact: true }).click();
  await expect(page.locator(".account-settings-dialog")).toBeVisible();
}

export async function selectModels(page: Page, label: "模型" | "Modèles") {
  const dialog = page.locator(".account-settings-dialog");
  const picker = dialog.locator(".account-settings-picker").getByRole("combobox");
  if (await picker.isVisible()) {
    await picker.click();
    await page.getByRole("option", { name: label, exact: true }).click();
  } else {
    await dialog.locator("nav").getByRole("button", { name: label, exact: true }).click();
  }
  await expect(dialog.getByRole("region", { name: label, exact: true })).toBeVisible();
}

export async function closeSettings(page: Page, label: "关闭" | "Fermer") {
  const dialog = page.locator(".account-settings-dialog");
  await dialog.locator(".account-settings-bar").getByRole("button", { name: label, exact: true }).click();
  await expect(dialog).toHaveCount(0);
}
