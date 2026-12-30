"use client";
import { LoadingStatus } from "@/components/activity-mark";
import { Banner } from "@astryxdesign/core/Banner";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { FileInput } from "@astryxdesign/core/FileInput";
import { FormTextInput } from "@/components/form-field";
import { ActionButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";
import { type FormEvent, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { authenticatedFetch } from "@/lib/auth-client";
import { Check, ChevronDown, CircleCheck } from "@/components/action-icons";
import { AccountSecurity } from "@/components/account-security";
import { avatarOptions, UserAvatar } from "@/components/user-avatar";
import { API, api, upload, type AvatarKey, type AuthOptions, type UserProfile } from "@/lib/api";
import "./profile-settings.css";

const AvatarCropper = dynamic(() => import("@/components/avatar-cropper").then(module => module.AvatarCropper), { ssr: false });

export function ProfileSettings() {
  const t = useT();

  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [readAttempt, setReadAttempt] = useState(0);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [options, setOptions] = useState<AuthOptions | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [avatarKey, setAvatarKey] = useState<AvatarKey>("forest");
  const [useDefaultAvatar, setUseDefaultAvatar] = useState(false);
  const [action, setAction] = useState<"save" | "verify" | "recrop" | "restore" | "upload" | "provider" | null>(null);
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
  const dirty = Boolean(profile && (displayName !== profile.display_name || avatarKey !== (profile.avatar_key || "forest") || (useDefaultAvatar && profile.avatar_url)));

  function finishEditing() {
    setEditing(false);
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) editButton.current?.focus();
    });
  }
  function cancelEditing() {
    if (!profile || busy) return;
    // Cropped photos are saved immediately. Cancel only discards pending fields.
    setDisplayName(profile.display_name);
    setAvatarKey(profile.avatar_key || "forest");
    setUseDefaultAvatar(false);
    setError("");
    setNotice("");
    finishEditing();
  }
  async function run(name: Exclude<typeof action, "upload" | "provider" | null>, callback: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true; setAction(name); setError(""); setNotice("");
    try { await callback(); } catch (reason) { setError(reason instanceof Error ? reason.message : "操作失败"); }
    finally { inFlight.current = false; setAction(null); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || !editing || !dirty || !displayName.trim()) return;
    await run("save", async () => {
      const updated = await api<UserProfile>("/api/v1/me", { method: "PATCH", body: JSON.stringify({ display_name: displayName, avatar_key: avatarKey, use_default_avatar: useDefaultAvatar }) });
      setProfile(updated); setDisplayName(updated.display_name); setAvatarKey(updated.avatar_key); setUseDefaultAvatar(false); setNotice("个人资料已保存。");
      finishEditing();
    });
  }
  function changeAvatar(selection: File | File[] | null) {
    const file = Array.isArray(selection) ? selection[0] : selection;
    if (!file) return;
    setNotice("");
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
      setProfile(updated); setUseDefaultAvatar(false); setAvatarKey(updated.avatar_key || "forest");
      setNotice("图片头像已保存。");
      if (displayName === updated.display_name) finishEditing();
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
    // AccountSecurity presents import errors. Keep the same lock as other profile writes.
    if (inFlight.current || dirty) throw new Error("其他资料正在保存，请稍后重试。");
    inFlight.current = true; setAction("provider"); setError(""); setNotice("");
    try {
      const updated = await api<UserProfile>(`/api/v1/me/avatar/${provider}`, { method: "POST" });
      setProfile(updated); setUseDefaultAvatar(false); setAvatarKey(updated.avatar_key || "forest");
    } finally { inFlight.current = false; setAction(null); }
  }
  async function restoreAvatar() {
    await run("restore", async () => {
      const updated = await api<UserProfile>("/api/v1/me/avatar", { method: "DELETE" });
      setProfile(updated); setUseDefaultAvatar(false); setAvatarKey(updated.avatar_key || "forest");
      setNotice("已恢复内置头像。");
      if (displayName === updated.display_name) finishEditing();
    });
  }
  async function verifyEmail() {
    if (!profile) return;
    await run("verify", async () => {
      const result = await api<{ message: string }>("/api/v1/auth/resend-verification", {
        method: "POST", body: JSON.stringify({ email: profile.email }),
      });
      setNotice(result.message);
    });
  }
  return <>
    <header className="settings-heading"><div><h1><T>{"个人资料与账号"}</T></h1></div></header>
    {!profile && error && <Banner className="settings-error" status="error" role="alert" title={t(error)}
      endContent={<ActionButton label={t("重试")} type="button" variant="ghost" onClick={() => { setError(""); setReadAttempt(value => value + 1); }} />} />}
    <form className="profile-settings profile-card" onSubmit={save}>
      {!editing && <section className="profile-identity" aria-label={t("基本信息")}>
        {profile ? <>
          <UserAvatar displayName={profile.display_name} avatarKey={profile.avatar_key} avatarURL={profile.avatar_url} size="large" />
          <div className="profile-summary">
            <h2>{profile.display_name || t("你的称呼")}</h2>
            <div className="profile-address">
              <span>{profile.email}</span>
              {profile.email_verified && <span className="profile-verified" title={t("邮箱已验证")}>
                <CircleCheck size={15} aria-hidden /><span className="visually-hidden">{t("邮箱已验证")}</span>
              </span>}
            </div>
          </div>
        </> : !error && <LoadingStatus label={t("正在载入账户信息…")} />}
        <ActionButton ref={editButton} label={t("编辑")} type="button" variant="secondary" isDisabled={busy || !profile}
          onClick={() => { setEditing(true); setError(""); setNotice(""); }} />
      </section>}
      {profile && editing && <section className="profile-editor" aria-label={t("基本信息")}>
        <div className="profile-photo-controls">
          <UserAvatar displayName={displayName || profile.display_name} avatarKey={avatarKey} avatarURL={useDefaultAvatar ? undefined : profile.avatar_url} size="large" />
          <div className="profile-photo-tools">
            <div className="profile-upload">
              <FileInput id="avatar-upload" label={t("上传头像图片")} isLabelHidden placeholder={t("上传图片")}
                accept="image/png,image/jpeg,image/gif" value={null} onChange={changeAvatar} isDisabled={busy} />
              {profile.avatar_url && <>
                <ActionButton label={t("调整裁剪")} isLoading={action === "recrop"} loadingLabel={t("正在读取图片…")}
                  variant="secondary" type="button" isDisabled={busy} onClick={() => void recropAvatar()} />
                <ActionButton label={t("恢复内置头像")} isLoading={action === "restore"} loadingLabel={t("处理中…")}
                  variant="ghost" type="button" isDisabled={busy} onClick={() => void restoreAvatar()} />
              </>}
            </div>
            <details className="avatar-guidance">
              <summary><T>{"头像文件需小于 2 MB"}</T><ChevronDown size={14} aria-hidden /></summary>
              <p><T>{"PNG、JPEG 或 GIF，小于 2 MB。上传后可拖动、缩放、旋转并预览圆形效果；GIF 使用首帧。确认裁剪后保存，取消不会更改头像。"}</T></p>
            </details>
          </div>
        </div>
        <RadioList controlClassName="avatar-picker" label={t("选择头像主题")} isLabelHidden
          value={!profile.avatar_url || useDefaultAvatar ? avatarKey : ""} isDisabled={busy}
          onChange={key => {
            const option = avatarOptions.find(theme => theme.key === key);
            if (!option) return;
            setAvatarKey(option.key);
            setUseDefaultAvatar(true);
            setNotice("");
          }}>
          {avatarOptions.map(option => <RadioListItem key={option.key} value={option.key} label={t(option.label)}
            startContent={<span aria-hidden className={`profile-swatch avatar-${option.key}`}><Check size={14} /></span>} />)}
        </RadioList>
        <div className="profile-fields">
          <FormTextInput fieldClassName="field" label={t("称呼")} value={displayName}
            onChange={event => { setDisplayName(event.target.value); setNotice(""); }}
            maxLength={60} required autoComplete="name" autoFocus disabled={busy} />
          <FormTextInput fieldClassName="field" label={t("账号邮箱")} value={profile.email} readOnly aria-readonly="true" />
        </div>
      </section>}
      {profile && !profile.email_verified && <div className="profile-email-status">
        <span>{t("邮箱尚未验证")}</span>
        {options?.email_verification_required && <ActionButton label={t("发送验证邮件")} isLoading={action === "verify"}
          loadingLabel={t("正在提交…")} variant="ghost" type="button" isDisabled={busy} onClick={() => void verifyEmail()} />}
      </div>}
      {profile && error && <Banner className="settings-error" status="error" role="alert" title={t(error)} />}
      {notice && <Banner className="account-feedback" status="success" role="status" title={t(notice)} />}
      {editing && <footer className="profile-actions">
        {dirty && <span>{t("资料更改尚未保存")}</span>}
        <ActionButton label={t("取消")} type="button" variant="ghost" isDisabled={busy} onClick={cancelEditing} />
        <ActionButton label={t("保存资料")} isLoading={action === "save"} loadingLabel={t("保存中…")}
          variant="primary" isDisabled={busy || !displayName.trim() || !dirty} type="submit" />
      </footer>}
    </form>
    {cropFile && <AvatarCropper key={`${cropFile.name}:${cropFile.lastModified}`} file={cropFile} onCancel={() => setCropFile(null)} onSave={saveCroppedAvatar} />}
    <AccountSecurity profile={profile} unsaved={dirty || busy} onPasswordSet={() => setProfile(value => value ? { ...value, has_password: true } : value)} onProviderAvatar={useProviderAvatar} />
  </>;
}
