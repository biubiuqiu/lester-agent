import { expect, type Page } from "@playwright/test";
import { fileWorkspaceTabId, workspaceTabElementId } from "../src/lib/workspace-tabs";

// A completed run updates the inventory but never opens a preview for the reader.
// Use stable IDs so this follows the same controls on phones and in every locale.
export async function openWorkspaceFile(page: Page, path: string) {
  const panel = page.locator(".computer-panel");
  const toggle = page.locator(".workspace-panel-button");
  if (!await panel.isVisible()) {
    await expect(toggle).toBeVisible();
    if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
  }
  await expect(panel).toBeVisible();
  const tab = panel.locator(`[id="${workspaceTabElementId(fileWorkspaceTabId(path))}"]`);
  if (await tab.count()) {
    await tab.click();
  } else {
    const files = panel.locator("#workspace-tab-files");
    if (await files.count()) await files.click();
    else {
      await panel.locator("#workspace-tab-add").click();
      await panel.locator(".workspace-add-menu > button").first().click();
    }
    await expect(files).toHaveAttribute("aria-selected", "true");
    const treeRow = (name: string) => panel.locator(`[data-tree-id=${JSON.stringify(name)}]`);
    const parts = path.split("/");
    const file = treeRow(path);
    for (let i = 1; i < parts.length; i++) {
      const directory = treeRow(parts.slice(0, i).join("/"));
      // Some fixtures already list a full relative path in the root directory.
      await expect(directory.or(file).first()).toBeVisible();
      if (await file.isVisible()) break;
      if (await directory.getAttribute("aria-expanded") !== "true") await directory.click();
    }
    await file.click();
  }
  await expect(tab).toHaveAttribute("aria-selected", "true");
}
