"use client";
import { Banner } from "@astryxdesign/core/Banner";
import { PendingSlot } from "@/components/activity-mark";
import { ContentButton } from "@/components/action-button";
import { useT } from "@/components/i18n";
import { DropdownMenu, DropdownMenuItem, DropdownMenuDivider } from "@astryxdesign/core/DropdownMenu";


import { useState, useRef } from "react";
import dynamic from "next/dynamic";
import { ChevronUp, LogOut, ShieldCheck, Settings } from "@/components/action-icons";
import { ProductGlyph } from "./product-glyph";
import { useRouter } from "next/navigation";
import { api, UserProfile } from "@/lib/api";
import { UserAvatar } from "./user-avatar";
import { clearViewState } from "@/lib/conversation-view-state";
import { useSpeech } from "./speech-provider";
import { useGuide } from "./user-guide";
import { workspaceReturnPath } from "@/lib/workspace-return";

const SettingsDialog = dynamic(() => import("./account-settings-dialog").then(m => m.AccountSettingsDialog));

const menuItems = [
  { label: "Agent 管理", path: "/app/agents", kind: "agent" },
  { label: "上下文库", path: "/app/contexts", kind: "context" },
] as const;

export function UserMenu({ user, onSettingsClose }: { user: UserProfile | null; onSettingsClose?: () => void }) {
  const t = useT();

  const router = useRouter();
  const speech = useSpeech();
  const guide = useGuide();
  const menu = useRef<HTMLDivElement>(null);
  const [settingsReturn, setSettingsReturn] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  function navigate(path: string) {
    const back = workspaceReturnPath(window.location.pathname + window.location.search);
    router.push(path.startsWith("/app/settings/") && back !== "/app" ? `${path}?returnTo=${encodeURIComponent(back)}` : path);
  }

  async function logout() {
    setLoggingOut(true);
    setError("");
    try {
      await api("/api/v1/auth/logout", { method: "POST" });
      clearViewState();
      router.replace("/login");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "退出失败");
    } finally {
      setLoggingOut(false);
    }
  }

  const name = user?.display_name || "Lester User";
  return <div className="user-menu" ref={menu}>
    <DropdownMenu placement="above" alignment="start" menuWidth={272} aria-label={t("账户与设置")}
      header={<div className="user-account-header">
        <header><UserAvatar displayName={name} avatarKey={user?.avatar_key} avatarURL={user?.avatar_url} />
          <span className="user-account-copy"><strong>{name}</strong><small>{user?.email || t("正在加载账户…")}</small></span></header>

      </div>}
      footer={error ? <Banner className="settings-error" status="error" role="alert" title={t(error)} /> : undefined}
      renderTrigger={trigger => <ContentButton {...trigger} type="button" className="user-menu-trigger">
        <UserAvatar displayName={name} avatarKey={user?.avatar_key} avatarURL={user?.avatar_url} />
        <span className="user-account-copy"><strong>{name}</strong><small>{user?.email || t("个人账户")}</small></span><ChevronUp className="user-menu-chevron" aria-hidden />
      </ContentButton>}>
      <DropdownMenuItem className="user-settings-trigger" label={t("设置")} icon={<Settings size={16} />} onClick={() => {
        // A modal can cover the microphone controls without changing the route.
        if (speech?.view.phase === "permission" || speech?.view.phase === "recording") speech.cancel();
        setSettingsReturn(workspaceReturnPath(window.location.pathname + window.location.search));
      }} />
      {user?.role === "admin" && <DropdownMenuItem label={t("管理后台")} icon={<ShieldCheck size={16} />} onClick={() => navigate("/admin/users")} />}
      {menuItems.map(item => <DropdownMenuItem className="glyph-trigger" key={item.path} label={t(item.label)} icon={<ProductGlyph appearance="navigation" kind={item.kind} size={16} />}
        onClick={() => navigate(item.path)} />)}
      <DropdownMenuDivider />
      {guide && <DropdownMenuItem className="glyph-trigger" label={t("新手引导")} icon={<ProductGlyph appearance="navigation" kind="onboarding" size={16} />} onClick={guide.open} />}
      <DropdownMenuItem className="glyph-trigger" label={t("帮助文档")} icon={<ProductGlyph appearance="navigation" kind="document" size={16} />} onClick={() => navigate("/docs")} />
      <DropdownMenuDivider />
      <DropdownMenuItem className="user-menu-logout" label={t(loggingOut ? "正在退出…" : "退出登录")} variant="destructive"
        icon={loggingOut ? <PendingSlot><LogOut size={16} /></PendingSlot> : <LogOut size={16} />}
        isDisabled={loggingOut} hasCloseOnSelect={false} onClick={() => void logout()} />
    </DropdownMenu>
    {settingsReturn && <SettingsDialog returnTo={settingsReturn} onClose={() => {
      setSettingsReturn(null);
      onSettingsClose?.();
      requestAnimationFrame(() => {
        const trigger = menu.current?.querySelector<HTMLButtonElement>(".user-menu-trigger");
        if (trigger?.getClientRects().length && !trigger.closest("[inert]") && !window.matchMedia("(max-width: 700px)").matches) trigger.focus({ preventScroll: true });
      });
    }} />}
  </div>;
}
