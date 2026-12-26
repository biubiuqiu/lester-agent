"use client";
import { LoadingStatus } from "@/components/activity-mark";
import { Banner } from "@astryxdesign/core/Banner";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";

import { FileInput } from "@astryxdesign/core/FileInput";
import { FormTextInput } from "@/components/form-field";
import { ActionButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";


import { FormEvent, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { authenticatedFetch } from "@/lib/auth-client";
import { API } from "@/lib/api";
import { Check, ChevronDown } from "lucide-react";
import { AccountSecurity } from "@/components/account-security";
import { avatarOptions, UserAvatar } from "@/components/user-avatar";
import { api, upload, AvatarKey, AuthOptions, UserProfile } from "@/lib/api";

const AvatarCropper = dynamic(() => import("@/components/avatar-cropper").then(module => module.AvatarCropper), { ssr: false });

export function ProfileSettings() {
  const t = useT();

  const [cropFile, setCropFile] = useState<File | null>(null);
  const [readAttempt, setReadAttempt] = useState(0);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [options, setOptions] = useState<AuthOptions | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [avatarKey, setAvatarKey] = useState<AvatarKey>("forest");
  const [useDefaultAvatar, setUseDefaultAvatar] = useState(false);
  const [action, setAction] = useState<"save" | "verify" | "recrop" | "restore" | "upload" | null>(null);
  const busy = action !== null;
  const inFlight = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api<UserProfile>("/api/v1/me", { signal: controller.signal }).then(value => {
      if (controller.signal.aborted) return;
      setProfile(value); setDisplayName(value.display_name); setAvatarKey(value.avatar_key || "forest");
    }).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "账户读取失败，请刷新重试"); });
    return () => controller.abort();
  }, [readAttempt]);
  useEffect(() => {
    let active = true;
    api<AuthOptions>("/api/v1/auth/options").then(value => { if (active) setOptions(value); }).catch(() => {});
    return () => { active = false; };
  }, []);
  const dirty = Boolean(profile && (displayName !== profile.display_name || avatarKey !== profile.avatar_key || (useDefaultAvatar && profile.avatar_url)));
  async function run(name: Exclude<typeof action, "upload" | null>, callback: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true; setAction(name); setError(""); setNotice("");
    try { await callback(); } catch (reason) { setError(reason instanceof Error ? reason.message : "操作失败"); }
    finally { inFlight.current = false; setAction(null); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || !dirty || !displayName.trim()) return;
    await run("save", async () => {
      const updated = await api<UserProfile>("/api/v1/me", { method: "PATCH", body: JSON.stringify({ display_name: displayName, avatar_key: avatarKey, use_default_avatar: useDefaultAvatar }) });
      setProfile(updated); setDisplayName(updated.display_name); setAvatarKey(updated.avatar_key); setUseDefaultAvatar(false); setNotice("个人资料已保存。");
    });
  }
  function changeAvatar(selection: File | File[] | null) {
    const file = Array.isArray(selection) ? selection[0] : selection;
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setError("请选择小于 2 MB 的图片。"); return; }
    if (!["image/png", "image/jpeg", "image/gif"].includes(file.type)) { setError("请选择 PNG、JPEG 或 GIF 图片。"); return; }
    setError(""); setCropFile(file);
  }
  async function saveCroppedAvatar(file: File) {
    if (inFlight.current) throw new Error("其他资料正在保存，请稍后重试。");
    inFlight.current = true; setAction("upload"); setError(""); setNotice("");
    try {
      const data = new FormData(); data.append("avatar", file);
      const updated = await upload<UserProfile>("/api/v1/me/avatar", data);
      setProfile(updated); setUseDefaultAvatar(false); setNotice("图片头像已保存。");
    } finally { inFlight.current = false; setAction(null); }
  }
  async function recropAvatar() {
    if (!profile?.avatar_url) return;
    await run("recrop", async () => {
      const response = await authenticatedFetch(API + profile.avatar_url);
      if (!response.ok) throw new Error("头像读取失败，请重试。");
      const blob = await response.blob();
      setCropFile(new File([blob], "avatar.png", { type: "image/png" }));
    });
  }
  async function useProviderAvatar(provider: "google" | "github") {
    const updated = await api<UserProfile>(`/api/v1/me/avatar/${provider}`, { method: "POST" });
    setProfile(updated); setUseDefaultAvatar(false);
  }
  return <>
    <header className="settings-heading"><div><h1><T>{"个人资料与账号"}</T></h1></div></header>
    {!profile && error && <Banner className="settings-error" status="error" role="alert" title={t(error)}
      endContent={<ActionButton label={t("重试")} type="button" variant="ghost" onClick={() => { setError(""); setReadAttempt(value => value + 1); }} />} />}
    <form className="profile-settings" onSubmit={save}>
      <section className="profile-identity">
        <UserAvatar displayName={displayName || profile?.display_name} avatarKey={avatarKey} avatarURL={useDefaultAvatar ? undefined : profile?.avatar_url} size="large" />
        <div>
          <h2>{displayName || t("你的称呼")}</h2>
          {!profile && !error && <LoadingStatus label={t("正在载入账户信息…")} />}
          {profile && <div className="profile-email-status">
            <span>{profile.email_verified ? <><Check size={14} aria-hidden /><T>{"邮箱已验证"}</T></> : t("邮箱尚未验证")}</span>
            {!profile.email_verified && options?.email_verification_required &&
              <ActionButton label={t("发送验证邮件")} isLoading={action === "verify"} loadingLabel={t("正在提交…")} variant="ghost" className="text-button" type="button" isDisabled={busy}
                onClick={() => void run("verify", async () => {
                  const result = await api<{ message: string }>("/api/v1/auth/resend-verification", { method: "POST", body: JSON.stringify({ email: profile.email }) });
                  setNotice(result.message);
                })} />}
          </div>}
        </div>
      </section>
      <section className="settings-card profile-card profile-fields" aria-label={t("基本信息")}>
        <FormTextInput fieldClassName="field" label={t("称呼")} value={displayName} onChange={event => { setDisplayName(event.target.value); setNotice(""); }} maxLength={60} required autoComplete="name" disabled={busy || !profile} />
        <FormTextInput fieldClassName="field" label={t("账号邮箱")} value={profile?.email || ""} readOnly aria-readonly="true" />
      </section>
      <section className="settings-card profile-card profile-avatar">
        <header>
          <h2><T>{"头像"}</T></h2>
          <div className="avatar-upload-actions"><FileInput id="avatar-upload" label={t("上传头像图片")} isLabelHidden placeholder={t("上传图片")} accept="image/png,image/jpeg,image/gif" value={null} onChange={changeAvatar} isDisabled={busy || !profile} />{profile?.avatar_url && <ActionButton label={t("调整裁剪")} isLoading={action === "recrop"} loadingLabel={t("正在读取图片…")} variant="secondary" type="button" isDisabled={busy} onClick={() => void recropAvatar()} />}{profile?.avatar_url && <ActionButton label={t("恢复内置头像")} isLoading={action === "restore"} loadingLabel={t("处理中…")} variant="ghost" type="button" className="text-button" isDisabled={busy} onClick={() => void run("restore", async () => { const updated = await api<UserProfile>("/api/v1/me/avatar", { method: "DELETE" }); setProfile(updated); setUseDefaultAvatar(false); setNotice("已恢复内置头像。"); })} />}</div>
        </header>
        <details className="profile-help avatar-guidance">
          <summary><T>{"头像文件需小于 2 MB"}</T><ChevronDown size={14} aria-hidden /></summary>
          <p><T>{"PNG、JPEG 或 GIF，小于 2 MB。上传后可拖动、缩放、旋转并预览圆形效果；GIF 使用首帧。确认裁剪后保存，取消不会更改头像。"}</T></p>
        </details>
        <RadioList
          controlClassName="avatar-picker"
          label={t("选择头像主题")}
          isLabelHidden
          value={!profile?.avatar_url || useDefaultAvatar ? avatarKey : ""}
          isDisabled={busy || !profile}
          onChange={key => {
            const option = avatarOptions.find(theme => theme.key === key);
            if (!option) return;
            setAvatarKey(option.key);
            setUseDefaultAvatar(true);
            setNotice("");
          }}
        >
          {avatarOptions.map(option => <RadioListItem key={option.key} value={option.key} label={t(option.label)}
            startContent={<UserAvatar displayName={displayName} avatarKey={option.key} />} />)}
        </RadioList>
      </section>
      {profile && error && <Banner className="settings-error" status="error" role="alert" title={t(error)} />}
      {notice && <Banner className="account-feedback" status="success" role="status" title={t(notice)} />}
      <footer className="profile-actions"><span>{dirty ? t("资料更改尚未保存") : ""}</span><ActionButton label={t("保存资料")} isLoading={action === "save"} loadingLabel={t("保存中…")} variant="primary" isDisabled={busy || !profile || !displayName.trim() || !dirty} type="submit" /></footer>
    </form>
    {cropFile && <AvatarCropper key={`${cropFile.name}:${cropFile.lastModified}`} file={cropFile} onCancel={() => setCropFile(null)} onSave={saveCroppedAvatar} />}
    <AccountSecurity profile={profile} unsaved={dirty || busy} onPasswordSet={() => setProfile(value => value ? { ...value, has_password: true } : value)} onProviderAvatar={useProviderAvatar} />
  </>;
}
