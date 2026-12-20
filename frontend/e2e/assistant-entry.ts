import { expect, type Page } from "@playwright/test";

// The launcher lives in narrow navigation. An open conversation persists when
// the window grows, so still exercise the full desktop layout and focus rules.
export async function launchAssistant(page: Page) {
  const viewport = page.viewportSize();
  const resize = viewport && viewport.width > 1000;
  if (resize) await page.setViewportSize({ width: 960, height: viewport.height });
  try {
    await page.locator(".personal-launcher-slot .personal-dock-launcher").click();
    await expect(page.locator("#personal-assistant-panel")).toBeVisible();
  } finally {
    if (resize) await page.setViewportSize(viewport);
  }
}
