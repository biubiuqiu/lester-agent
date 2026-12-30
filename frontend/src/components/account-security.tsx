"use client";
import { LoadingStatus } from "@/components/activity-mark";
import { Banner } from "@astryxdesign/core/Banner";

import { FormTextInput } from "@/components/form-field";
import { ActionButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";

import { type FormEvent, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { LockKeyhole } from "@/components/action-icons";
import { api, AuthIdentity, AuthOptions, UserProfile } from "@/lib/api";
import { nativeShellSnapshot, nativeShellServerSnapshot, subscribeNativeShell } from "@/lib/native-shell";
import { oauthErrors } from "@/lib/auth-ui";
import { AuthProviderIcon } from "./auth-provider-icon";

export function AccountSecurity({ profile, unsaved, onPasswordSet, onProviderAvatar }: { profile: UserProfile | null; unsaved: boolean; onPasswordSet: () => void; onProviderAvatar: (provider: "google" | "github") => Promise<void> }) {
  const t = useT();
  const native = useSyncExternalStore(subscribeNativeShell, nativeShellSnapshot, nativeShellServerSnapshot);

  const [reading, setReading] = useState(true);
  const [identities, setIdentities] = useState<AuthIdentity[]>([]);
  const [options, setOptions] = useState<AuthOptions | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [action, setAction] = useState("");
  const actionRef = useRef(false);
  const [editingPassword, setEditingPassword] = useState(false);
  const passwordTrigger = useRef<HTMLButtonElement>(null);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const confirmationInput = useRef<HTMLInputElement>(null);
  const mismatchId = useId();
  const [checkedPassword, setCheckedPassword] = useState(false);
  const mismatch = checkedPassword && password !== confirmation;
  const initialURL = useRef<URL | null>(null);

  useEffect(() => {
    let active = true;
    const url = initialURL.current ??= new URL(window.location.href);
    const authError = url.searchParams.get("auth_error");
    if (authError || url.searchParams.has("auth")) window.history.replaceState(null, "", "/app/settings/profile");
    Promise.all([api<{ identities: AuthIdentity[] }>("/api/v1/me/identities"), api<AuthOptions>("/api/v1/auth/options")]).then(([result, value]) => {
      if (active) {
        setIdentities(result.identities); setOptions(value);
        if (authError) setError(oauthErrors[authError] || oauthErrors.provider_error);
        if (url.searchParams.get("auth") === "linked") setNotice("第三方登录已绑定。");
      }
    }).catch(reason => { if (active) setError(authError ? oauthErrors[authError] || oauthErrors.provider_error : reason instanceof Error ? reason.message : "登录方式读取失败，请刷新重试"); })
      .finally(() => { if (active) setReading(false); });
    return () => { active = false; };
  }, []);

  async function run(name: string, callback: () => Promise<void>) {
    if (actionRef.current) return;
    actionRef.current = true; setAction(name); setError(""); setNotice("");
    try { await callback(); } catch (reason) { setError(reason instanceof Error ? reason.message : "操作失败，请重试"); }
    finally { actionRef.current = false; setAction(""); }
  }
  function closePasswordForm() {
    setCheckedPassword(false);
    setCurrent(""); setPassword(""); setConfirmation("");
    setEditingPassword(false);
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) passwordTrigger.current?.focus();
    });
  }
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmation) {
      setCheckedPassword(true);
      confirmationInput.current?.focus();
      confirmationInput.current?.select();
      return;
    }
    setCheckedPassword(false);
    await run("password", async () => {
      await api("/api/v1/me/password", { method: "PATCH", body: JSON.stringify({ current_password: current, password }) });
      closePasswordForm(); onPasswordSet(); setNotice("密码已保存，其他设备的登录已退出。");
    });
  }
  const hasPassword = profile?.has_password !== false;
  const passwordLabel = hasPassword ? t("修改密码") : t("设置登录密码");
  return <section className="account-security">
    <h2><T>{"登录方式"}</T></h2>
    <div>
      {options ? <div className="identity-list">{(["google", "github"] as const).map(provider => {
        const identity = identities.find(item => item.provider === provider);
        const configured = options.providers.includes(provider);
        const lastMethod = profile?.has_password === false && identities.filter(item => item.provider !== provider && options.providers.includes(item.provider)).length === 0 && Boolean(identity);
        const name = provider === "google" ? "Google" : "GitHub";
        return <div className="identity-row" key={provider} role="group" aria-label={name}>
          <div className="identity-info">
            <AuthProviderIcon provider={provider} />
            <div>
              <strong>{name}</strong>
              <small>{identity ? identity.email : configured ? t("尚未绑定") : t("此部署尚未配置")}</small>
            </div>
          </div>
          <div className="identity-actions">
            {identity ? <>
              {identity.has_avatar && <ActionButton label={t("使用其头像")} isLoading={action === `avatar-${provider}`}
                loadingLabel={t("处理中…")} variant="ghost" type="button" isDisabled={Boolean(action) || !profile || unsaved}
                onClick={() => void run(`avatar-${provider}`, async () => {
                  await onProviderAvatar(provider);
                  setNotice("已使用第三方头像。");
                })} />}
              <ActionButton label={t("解除绑定")} isLoading={action === `unlink-${provider}`}
                loadingLabel={t("处理中…")} variant="secondary" type="button" isDisabled={Boolean(action) || !profile || lastMethod}
                tooltip={lastMethod ? t("先设置密码或绑定另一种登录方式") : undefined}
                onClick={() => void run(`unlink-${provider}`, async () => {
                  await api(`/api/v1/me/identities/${provider}`, { method: "DELETE" });
                  setIdentities(items => items.filter(item => item.provider !== provider));
                  setNotice("已解除绑定，其他设备的登录已退出。");
                })} />
            </> : configured && <ActionButton label={t("绑定账号")} isLoading={action === `link-${provider}`}
              loadingLabel={t("前往授权…")} variant="secondary" type="button"
              isDisabled={native || Boolean(action) || !profile || unsaved} onClick={() => void run(`link-${provider}`, async () => {
                const result = await api<{ url: string }>(`/api/v1/me/identities/${provider}/link`, { method: "POST" });
                window.location.assign(result.url);
              })} />}
          </div>
        </div>;
      })}</div> : reading ? <LoadingStatus className="profile-help" label={t("正在读取登录方式…")} /> : null}
      <div className="identity-row">
        <div className="identity-info"><LockKeyhole size={20} aria-hidden /><strong>{t("密码")}</strong></div>
        {!editingPassword && <ActionButton ref={passwordTrigger} label={passwordLabel} type="button" variant="secondary"
          isDisabled={Boolean(action) || !profile} onClick={() => setEditingPassword(true)} />}
      </div>
      {editingPassword && <form className="account-password-form" aria-label={passwordLabel} onSubmit={changePassword}>
        {hasPassword && <FormTextInput fieldClassName="field" label={t("当前密码")} value={current}
          onChange={event => setCurrent(event.target.value)} type="password" autoComplete="current-password"
          maxLength={1024} required autoFocus disabled={Boolean(action) || !profile} />}
        <FormTextInput fieldClassName="field" label={t("新密码")} value={password}
          onChange={event => setPassword(event.target.value)} type="password" autoComplete="new-password"
          minLength={10} maxLength={1024} required autoFocus={!hasPassword} disabled={Boolean(action) || !profile} />
        <FormTextInput ref={confirmationInput} fieldClassName="field" label={t("确认新密码")}
          value={confirmation} onChange={event => setConfirmation(event.target.value)}
          type="password" autoComplete="new-password" required disabled={Boolean(action) || !profile}
          status={mismatch ? { type: "error" } : undefined} aria-describedby={mismatch ? mismatchId : undefined} />
        {mismatch && <div id={mismatchId}><Banner status="error" role="alert" title={t("两次输入的密码不一致")} /></div>}
        <p className="profile-help"><T>{"至少 10 个字符。第三方登录账号设置密码后，也可以使用账号邮箱登录。"}</T> <T>{"保存后保留当前登录，退出其他设备。"}</T></p>
        <footer className="profile-actions">
          <ActionButton label={t("取消")} type="button" variant="ghost" isDisabled={Boolean(action)}
            onClick={closePasswordForm} />
          <ActionButton label={t("保存密码")} isLoading={action === "password"} loadingLabel={t("保存中…")}
            variant="primary" isDisabled={Boolean(action) || !profile} type="submit" />
        </footer>
      </form>}
    </div>
    {native && <p className="profile-help">{t("第三方账号绑定请在网页版完成；App 支持使用已绑定的登录方式。")}</p>}
    {identities.length > 0 && <p className="profile-help">{t("至少保留一种可用登录方式；解除绑定会退出其他设备。")}</p>}
    {!native && options?.providers.some(provider => !identities.some(identity => identity.provider === provider)) &&
      <p className="profile-help">{unsaved ? t("绑定会离开本页，请先保存资料更改。") : t("相同邮箱不会自动合并账户。")}</p>}
    {error && <Banner className="settings-error" status="error" role="alert" title={t(error)} />}
    {notice && <Banner className="account-feedback" status="success" role="status" title={t(notice)} />}
  </section>;
}
