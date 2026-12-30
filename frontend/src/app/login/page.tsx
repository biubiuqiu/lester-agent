"use client";

import { TextInput, type TextInputProps } from "@astryxdesign/core/TextInput";
import { Banner } from "@astryxdesign/core/Banner";
import { ActionButton } from "@/components/action-button";
import { LanguageSelect } from "@/components/i18n";
import { T, useT } from "@/components/i18n";


import { FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Eye, EyeOff, Mail } from "@/components/action-icons";
import { Brand } from "@/components/brand";
import { AuthProviderIcon } from "@/components/auth-provider-icon";
import { oauthErrors } from "@/lib/auth-ui";
import { API, api, AuthOptions } from "@/lib/api";

import { safeLoginReturn } from "@/lib/auth-client";

type Mode = "login" | "register" | "forgot" | "reset" | "verify";

// Keep HTML constraint validation and the hydration guard on the native control.
function LoginInput({ minLength, maxLength, ...props }: TextInputProps & { minLength?: number; maxLength?: number }) {
  const constraints = { required: true, disabled: props.isDisabled, minLength, maxLength };
  return <TextInput size="lg" {...props} {...constraints} />;
}

function loginURL(initial: URL | null, requestedMode?: string | null) {
  const params = new URLSearchParams();
  if (requestedMode === "reset" || requestedMode === "verify") params.set("mode", requestedMode);
  const returnTo = safeLoginReturn(initial?.searchParams.get("returnTo") ?? null);
  if (returnTo !== "/app") params.set("returnTo", returnTo);
  return `/login${params.size ? `?${params}` : ""}`;
}

export default function Login() {
  const t = useT();
  // Keep server-rendered controls disabled until the URL has selected the form.
  const [hydrated, setHydrated] = useState(false);

  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [options, setOptions] = useState<AuthOptions | null>(null);
  const [optionsError, setOptionsError] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [action, setAction] = useState<"submit" | "resend" | null>(null);
  const [navigating, startNavigation] = useTransition();
  const disabled = action !== null || navigating || !hydrated;
  const inFlight = useRef(false);
  const [showPassword, setShowPassword] = useState(false);
  const initialURL = useRef<URL | null>(null);
  const [returnTo, setReturnTo] = useState("/app");

  useEffect(() => {
    let active = true;
    const url = initialURL.current ??= new URL(window.location.href);
    const requestedMode = url.searchParams.get("mode");
    const authError = url.searchParams.get("auth_error");
    if (url.hash || authError) window.history.replaceState(null, "", loginURL(initialURL.current, requestedMode));
    // A slow provider list must never leave the login form active on a reset link
    // or change the selected mode after the user has returned to sign-in.
    queueMicrotask(() => {
      if (!active) return;
      setReturnTo(safeLoginReturn(url.searchParams.get("returnTo")));
      if (requestedMode === "reset" || requestedMode === "verify") {
        setMode(requestedMode);
        const linkToken = new URLSearchParams(url.hash.slice(1)).get("token") || "";
        setToken(linkToken);
        if (!linkToken) setError(requestedMode === "reset" ? "重设链接无效，请重新申请。" : "验证链接缺少令牌，请重新发送验证邮件。");
      }
      if (authError) setError(oauthErrors[authError] || oauthErrors.provider_error);
      setHydrated(true);
    });
    api<AuthOptions>("/api/v1/auth/options").then(value => {
      if (active) setOptions(value);
    }).catch(() => { if (active) setOptionsError(true); });
    return () => { active = false; };
  }, []);

  function changeMode(next: Mode) {
    if (disabled) return;
    setMode(next); setPassword(""); setConfirmation(""); setShowPassword(false); setError(""); setNotice(""); setToken("");
    window.history.replaceState(null, "", loginURL(initialURL.current));
  }
  async function act(operation: "submit" | "resend", action: () => Promise<void>) {
    if (inFlight.current || navigating) return;
    inFlight.current = true; setAction(operation); setError(""); setNotice("");
    try { await action(); } catch (reason) { setError(reason instanceof Error ? reason.message : "请求失败，请稍后重试"); }
    finally { inFlight.current = false; setAction(null); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hydrated) return;
    if ((mode === "register" || mode === "reset") && password !== confirmation) {
      setError("两次输入的密码不一致");
      event.currentTarget.querySelector<HTMLInputElement>('input[name="confirmation"]')?.select();
      return;
    }
    await act("submit", async () => {
      if (mode === "forgot") {
        const result = await api<{ message: string }>("/api/v1/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }); setNotice(result.message); return;
      }
      if (mode === "verify") {
        if (!token) throw new Error("验证链接缺少令牌，请重新发送验证邮件。");
        await api("/api/v1/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) });
        changeMode("login"); setNotice("邮箱已验证，现在可以登录。"); return;
      }
      if (mode === "reset") {
        if (!token) throw new Error("重设链接无效，请重新申请。");
        await api("/api/v1/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) });
        changeMode("login"); setNotice("密码已重设，其他登录已退出。请用新密码登录。"); return;
      }
      const result = await api<{ verification_required?: boolean }>(`/api/v1/auth/${mode}`, { method: "POST", body: JSON.stringify({ email, password, displayName: name }) });
      if (result?.verification_required) { changeMode("login"); setNotice("验证邮件已发送，请验证邮箱后再登录。"); return; }
      startNavigation(() => {
        router.replace(safeLoginReturn(initialURL.current?.searchParams.get("returnTo") ?? null));
        router.refresh();
      });
    });
  }
  const passwordMode = mode === "login" || mode === "register" || mode === "reset";
  const title = { login: t("欢迎回来"), register: t("创建你的 Lester 账号"), forgot: t("找回密码"), reset: t("设置新密码"), verify: t("验证你的邮箱") }[mode];
  return <main className="login-page auth-entry">
    <div className="auth-sky" aria-hidden="true">
      <strong><T>{"Lester 给你一台云电脑"}</T></strong>
      <Image src="/home/computer.webp" width={1254} height={1254} alt="" unoptimized />
    </div>
    <section className="login-card" aria-labelledby="login-title">
      <div className="login-brand"><Brand /><LanguageSelect compact /></div>
      <div className="login-copy" key={mode}><h1 id="login-title">{title}</h1><p>{mode === "forgot" ? t("输入账号邮箱，我们会发送密码重设链接。") : mode === "reset" ? t("新密码保存后，其他设备的登录将失效。") : mode === "verify" ? t("确认邮箱后，即可进入你的个人工作区。") : t("描述目标，让 Lester 完成工作。文件与成果都留在你的工作区。")}</p></div>
      {(mode === "login" || mode === "register") && options && options.providers.length > 0 && <div className="auth-social"><div aria-label={t("第三方登录")}>{options.providers.map(provider => <a className="auth-provider-button" key={provider} href={`${API}/api/v1/auth/oauth/${provider}/start?returnTo=${encodeURIComponent(returnTo)}`} aria-disabled={disabled} onClick={event => { if (disabled) event.preventDefault(); }}><AuthProviderIcon provider={provider} />{t("使用 {0} 继续", [provider === "google" ? "Google" : "GitHub"])}</a>)}</div><p>{mode === "register" ? t("或使用邮箱注册") : t("或使用邮箱登录")}</p></div>}
      <form onSubmit={submit} aria-busy={disabled}>
        {mode === "register" && <LoginInput label={t("称呼")} htmlName="displayName" value={name} onChange={setName} maxLength={60} autoComplete="name" placeholder={t("我们该怎么称呼你？")} isDisabled={disabled} />}
        {mode !== "reset" && mode !== "verify" && <LoginInput label={t("邮箱")} htmlName="email" value={email} onChange={setEmail} type="email" maxLength={254} autoComplete="email" placeholder="you@example.com" isDisabled={disabled} />}
        {passwordMode && <>
          <div className="login-password-control">
            <LoginInput id="login-password" htmlName="password" label={t(mode === "reset" ? "新密码" : "密码")}
              type={showPassword ? "text" : "password"} value={password} onChange={value => { setPassword(value); if (error === "两次输入的密码不一致") setError(""); }}
              minLength={mode === "login" ? undefined : 10} maxLength={1024} isDisabled={disabled}
              autoComplete={mode === "login" ? "current-password" : "new-password"} aria-describedby={mode !== "login" ? "password-help" : undefined} />
            <ActionButton label={t(showPassword ? "隐藏密码" : "显示密码")} icon={showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              type="button" isIconOnly variant="ghost" aria-pressed={showPassword} isDisabled={disabled} onClick={() => setShowPassword(value => !value)} />
            {mode === "login" && options?.password_reset_enabled && <ActionButton label={t("忘记密码？")} variant="ghost" type="button" className="auth-forgot" isDisabled={disabled} onClick={() => changeMode("forgot")} />}
          </div>
          {mode !== "login" && <small id="password-help" className="field-help"><T>{"至少 10 个字符，建议使用不重复的密码。"}</T></small>}
        </>}
        {(mode === "register" || mode === "reset") && <LoginInput label={t("确认密码")} htmlName="confirmation" type={showPassword ? "text" : "password"} value={confirmation} onChange={value => { setConfirmation(value); if (error === "两次输入的密码不一致") setError(""); }} autoComplete="new-password" isDisabled={disabled} />}
        {error && <Banner status="error" title={t(error)} role="alert" />}
        {notice && <Banner status="success" title={t(notice)} role="status" />}
        <ActionButton isLoading={action === "submit" || navigating} loadingLabel={t("处理中…")} label={{ login: t("登录"), register: t("创建账号"), forgot: t("发送重设邮件"), reset: t("保存新密码"), verify: t("确认并验证邮箱") }[mode]} variant="primary" isDisabled={disabled || ((mode === "reset" || mode === "verify") && !token) || (mode === "register" && !options?.registration_enabled)} type="submit" />
      </form>
      {mode === "register" && options?.email_verification_required && <p className="auth-registration-note"><Mail size={14} /><T>{"注册后需验证邮箱，才会进入工作区。"}</T></p>}
      <div className="auth-alternatives">
        {mode === "login" || mode === "register" ? <>{options?.registration_enabled && <ActionButton label={mode === "login" ? t("没有账号？创建一个") : t("已有账号？去登录")} variant="ghost" type="button" className="text-button" isDisabled={disabled} onClick={() => changeMode(mode === "login" ? "register" : "login")} />}{options && !options.registration_enabled && <p className="auth-registration-note"><T>{"此部署已关闭新账号注册，现有账号仍可登录。"}</T></p>}</> : <ActionButton label={t("返回登录")} variant="ghost" icon={<ArrowLeft size={14} />} type="button" className="text-button" isDisabled={disabled} onClick={() => changeMode("login")} />}
        {options?.email_verification_required && mode === "login" && <ActionButton label={t("重新发送验证邮件")} isLoading={action === "resend"} loadingLabel={t("发送中")} variant="ghost" type="button" className="text-button auth-resend" isDisabled={disabled || !email.trim()} onClick={() => void act("resend", async () => { const result = await api<{ message: string }>("/api/v1/auth/resend-verification", { method: "POST", body: JSON.stringify({ email }) }); setNotice(result.message); })} />}
      </div>
      {optionsError && <p className="auth-config-error" role="alert"><T>{"登录选项暂时无法读取，请刷新重试。邮箱登录仍可尝试。"}</T></p>}
      <nav className="login-public-links" aria-label={t("项目与帮助")}><Link href="/"><T>{"了解 Lester"}</T></Link><Link href="/docs"><T>{"帮助文档"}</T></Link></nav>
    </section>
  </main>;
}
