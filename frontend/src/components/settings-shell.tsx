"use client";

import { ActionButton, ContentButton } from "@/components/action-button";
import { AssistantLauncherSlot } from "@/components/personal-assistant-dock";
import { LanguageSelect, T, useT } from "@/components/i18n";

import { type KeyboardEvent, type ReactNode, useEffect, useRef } from "react";
import { ChevronLeft } from "@/components/action-icons";
import { ProductGlyph } from "./product-glyph";
import { useRouter } from "next/navigation";
import { Brand } from "./brand";
import { GuideLauncher, useGuide } from "./user-guide";
import { workspaceReturnPath } from "@/lib/workspace-return";

export const settingsSections = [
  { id: "profile", label: "个人资料", icon: "profile" },
  { id: "memory", label: "记忆", icon: "memory" },
  { id: "models", label: "模型", icon: "model" },
  { id: "connectors", label: "应用连接", icon: "connections" },
  { id: "sandbox", label: "Computer", icon: "computer" },
  { id: "skills", label: "Skill 广场", icon: "skill" },
  { id: "automations", label: "自动任务", icon: "automation" },
] as const;

export type SettingsSection = typeof settingsSections[number]["id"];

export function SettingsNavigation({ active, onSelect }: { active: SettingsSection; onSelect: (id: SettingsSection) => void }) {
  const t = useT();
  const navigation = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = navigation.current;
    if (!node) return;
    const reveal = () => {
      if (node.scrollWidth > node.clientWidth) node.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(node);
    reveal();
    return () => observer.disconnect();
  }, [active, t]);
  function moveFocus(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const nav = event.currentTarget;
    const buttons = Array.from(nav.querySelectorAll("button"));
    const current = buttons.findIndex(button => button === document.activeElement);
    if (current < 0) return;
    const horizontal = getComputedStyle(nav).flexDirection === "row";
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
      : event.key === (horizontal ? "ArrowRight" : "ArrowDown") ? current + 1
      : event.key === (horizontal ? "ArrowLeft" : "ArrowUp") ? current - 1 : null;
    if (next === null) return;
    event.preventDefault();
    buttons[(next + buttons.length) % buttons.length].focus();
  }
  return <nav className="settings-navigation" ref={navigation} aria-label={t("设置")} onKeyDown={moveFocus}>
    {settingsSections.map(({ id, label, icon }) => <ActionButton key={id} type="button" label={t(label)}
      variant="ghost" aria-current={active === id ? "page" : undefined}
      className={active === id ? "glyph-trigger active" : "glyph-trigger"} onClick={() => onSelect(id)}>
      <span className="settings-nav-item"><ProductGlyph kind={icon} size={20} appearance="navigation" /><span>{t(label)}</span></span>
    </ActionButton>)}
  </nav>;
}

export function SettingsShell({ active, children, returnTo = "/app" }: { active: SettingsSection; children: ReactNode; returnTo?: string }) {
  const router = useRouter();
  const guide = useGuide();
  const t = useT();
  const returnPath = () => {
    const requested = new URLSearchParams(window.location.search).get("returnTo") || returnTo;
    return workspaceReturnPath(requested);
  };
  const navigate = (section: string) => {
    const back = returnPath();
    router.push(`/app/settings/${section}${back === "/app" ? "" : `?returnTo=${encodeURIComponent(back)}`}`);
  };
  return <main className="settings-shell">
    <aside className="settings-sidebar">
      <div className="settings-sidebar-brand"><Brand /></div>
      <SettingsNavigation active={active} onSelect={navigate} />
      <div className="settings-sidebar-utilities"><LanguageSelect />
      <AssistantLauncherSlot /><GuideLauncher />
      <ContentButton className="back-button" aria-label={t("返回工作区")} title={t("返回工作区")} onClick={() => router.push(returnPath())}><ChevronLeft /><span className="back-button-label"><T>{"返回工作区"}</T></span></ContentButton></div>
    </aside>
    <section className="settings-main" data-section={active}>{guide?.settingsHint}{children}</section>
  </main>;
}
