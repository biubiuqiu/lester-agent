import { expect, test } from "@playwright/test";

test("button feedback follows mouse, touch and keyboard activation without moving the target", async ({ context, page }, info) => {
  await context.route("**/api/v1/auth/options", route => route.fulfill({
    json: { providers: [], registration_enabled: true, email_verification_required: false, password_reset_enabled: false },
  }));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/login");
  const eye = page.locator(".login-password-control button[aria-pressed]");
  await expect(eye).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".auth-alternatives .text-button")).toBeVisible();
  const geometry = () => eye.evaluate(button => {
    if (!(button instanceof HTMLButtonElement)) throw new Error("Expected a password toggle button");
    return [button.offsetWidth, button.offsetHeight, button.offsetLeft, button.offsetTop];
  });
  const before = await geometry();
  await eye.evaluate(button => {
    if (!(button instanceof HTMLButtonElement)) throw new Error("Expected a password toggle button");
    for (const type of ["animationstart", "animationend"] as const) {
      button.addEventListener(type, event => {
        if (event.animationName === "lester-release" && event.pseudoElement === "::after") {
          button.dataset[type] = String(Number(button.dataset[type] || 0) + 1);
        }
      });
    }
  });

  if (info.project.name === "mobile") await eye.tap();
  else await eye.click();
  await expect(eye).toHaveAttribute("aria-pressed", "true");
  await expect(eye).toHaveAttribute("data-animationend", "1");
  await expect(eye).not.toHaveAttribute("data-lester-release");
  await eye.press("Space");
  await expect(eye).toHaveAttribute("aria-pressed", "false");
  await expect(eye).toHaveAttribute("data-animationend", "2");
  await expect(eye).toBeFocused();
  expect(await geometry()).toEqual(before);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await eye.press("Enter");
  await expect(eye).toHaveAttribute("aria-pressed", "true");
  await expect(eye).not.toHaveAttribute("data-lester-release");
  await expect(eye).toHaveAttribute("data-animationstart", "2");
});
