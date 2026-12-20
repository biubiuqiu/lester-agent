import { test, expect } from "@playwright/test";

test("a pending options request cannot delay a reset link or revert a new login draft", async ({ page, context }) => {
  await context.addCookies([{ name: "lester_locale", value: "zh-CN", url: "http://127.0.0.1:13020" }]);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const submissions: string[] = [];
  await page.route("**/api/v1/auth/options", async route => {
    await pending;
    await route.fulfill({ json: { providers: [], registration_enabled: true, password_reset_enabled: true } });
  });
  page.on("request", request => { if (request.method() === "POST") submissions.push(request.url()); });
  try {
    await page.goto("/login?mode=reset&returnTo=%2Fapp%2Fnew#token=fixture-link");
    await expect(page.getByRole("heading", { name: "设置新密码" })).toBeVisible();
    await expect(page.getByRole("button", { name: "保存新密码" })).toBeEnabled();
    await expect(page).toHaveURL(/\/login\?mode=reset&returnTo=%2Fapp%2Fnew$/);
    await page.getByRole("button", { name: "返回登录" }).click();
    const email = page.getByLabel("邮箱", { exact: true });
    await email.fill("draft@example.test");
    release();
    await expect(page.getByRole("button", { name: "没有账号？创建一个" })).toBeVisible();
    await expect(email).toHaveValue("draft@example.test");
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fapp%2Fnew$/);
    expect(submissions).toEqual([]);
  } finally { release(); }
});

test("a verification link with no token explains why confirmation is unavailable", async ({ page, context }) => {
  await context.addCookies([{ name: "lester_locale", value: "zh-CN", url: "http://127.0.0.1:13020" }]);
  await page.route("**/api/v1/auth/options", route => route.fulfill({ json: { providers: [], registration_enabled: true } }));
  await page.goto("/login?mode=verify");
  await expect(page.locator(".login-card").getByRole("alert")).toContainText("验证链接缺少令牌");
  await expect(page.getByRole("button", { name: "确认并验证邮箱" })).toBeDisabled();
  await page.getByRole("button", { name: "返回登录" }).click();
  await expect(page.locator(".login-card").getByRole("alert")).toHaveCount(0);
  await expect(page.getByLabel("邮箱", { exact: true })).toBeEnabled();
});
