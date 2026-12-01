"use client";
import { Banner } from "@astryxdesign/core/Banner";
import { ContentButton } from "@/components/action-button";
import { LanguageSelect, useT } from "@/components/i18n";
import { DropdownMenu, DropdownMenuItem, DropdownMenuDivider } from "@astryxdesign/core/DropdownMenu";


import { useState } from "react";
import { LogOut, MoreHorizontal, ShieldCheck } from "lucide-react";
import { ProductGlyph } from "./product-glyph";
import { useRouter } from "next/navigation";
import { api, UserProfile } from "@/lib/api";
import { UserAvatar } from "./user-avatar";
import { clearViewState } from "@/lib/conversation-view-state";
import { useGuide } from "./user-guide";
import { workspaceReturnPath } from "@/lib/workspace-return";

const menuItems = [
  { label: "Agent 管理", path: "/app/agents", kind: "agent" },
  { label: "上下文库", path: "/app/contexts", kind: "context" },
  { label: "自动任务", path: "/app/settings/automations", kind: "automation" },
  { label: "个人资料", path: "/app/settings/profile", kind: "profile" },
  { label: "记忆", path: "/app/settings/memory", kind: "memory" },
  { label: "模型", path: "/app/settings/models", kind: "model" },
  { label: "应用连接", path: "/app/settings/connectors", kind: "connections" },
  { label: "Computer", path: "/app/settings/sandbox", kind: "computer" },
  { label: "Skill 广场", path: "/app/settings/skills", kind: "skill" },
  { label: "项目官网", path: "/", kind: "web" },
  { label: "帮助文档", path: "/docs", kind: "onboarding" },
] as const;

export function UserMenu({ user }: { user: UserProfile | null }) {
  const t = useT();

  const router = useRouter();
  const guide = useGuide();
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
  return <div className="user-menu">
    <DropdownMenu placement="above" alignment="start" menuWidth={272} aria-label={t("账户与设置")}
      header={<div className="user-account-header">
        <header><UserAvatar displayName={name} avatarKey={user?.avatar_key} avatarURL={user?.avatar_url} />
          <span><strong>{name}</strong><small>{user?.email || t("正在加载账户…")}</small></span></header>
        <LanguageSelect />
      </div>}
      footer={error ? <Banner className="settings-error" status="error" role="alert" title={t(error)} /> : undefined}
      renderTrigger={trigger => <ContentButton {...trigger} type="button" className="user-menu-trigger">
        <UserAvatar displayName={name} avatarKey={user?.avatar_key} avatarURL={user?.avatar_url} />
        <span><strong>{name}</strong><small>{user?.email || t("个人账户")}</small></span><MoreHorizontal />
      </ContentButton>}>
      {guide && <DropdownMenuItem label={t("新手引导")} icon={<ProductGlyph kind="onboarding" size={19} />} onClick={guide.open} />}
      {user?.role === "admin" && <DropdownMenuItem label={t("管理后台")} icon={<ShieldCheck size={19} />} onClick={() => navigate("/admin/users")} />}
      {menuItems.map(item => <DropdownMenuItem key={item.path} label={t(item.label)} icon={<ProductGlyph kind={item.kind} size={19} />}
        onClick={() => navigate(item.path)} />)}
      <DropdownMenuDivider />
      <DropdownMenuItem className="user-menu-logout" label={t(loggingOut ? "正在退出…" : "退出登录")} variant="destructive"
        icon={<LogOut size={19} />} isDisabled={loggingOut} hasCloseOnSelect={false} onClick={() => void logout()} />
    </DropdownMenu>
  </div>;
}
