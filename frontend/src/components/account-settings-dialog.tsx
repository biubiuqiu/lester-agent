"use client";
import { LoadingStatus } from "@/components/activity-mark";

import dynamic from "next/dynamic";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Dialog } from "@astryxdesign/core/Dialog";
import { Selector } from "@astryxdesign/core/Selector";
import { X } from "lucide-react";
import { ActionButton } from "./action-button";
import { LanguageSelect, useT } from "./i18n";
import { SettingsNavigation, settingsSections, type SettingsSection } from "./settings-shell";

function LoadingSection() {
  const t = useT();
  return <LoadingStatus label={t("正在载入…")} />;
}

const Profile = dynamic(() => import("./profile-settings").then(m => m.ProfileSettings), { loading: LoadingSection });
const Memory = dynamic(() => import("./memory-settings").then(m => m.MemorySettings), { loading: LoadingSection });
const Models = dynamic(() => import("./model-settings").then(m => m.ModelSettings), { loading: LoadingSection });
const Connections = dynamic(() => import("./app-connections").then(m => m.AppConnections), { loading: LoadingSection });
const Sandbox = dynamic(() => import("./sandbox-settings").then(m => m.SandboxSettings), { loading: LoadingSection });
const Skills = dynamic(() => import("./skill-marketplace").then(m => m.SkillMarketplace), { loading: LoadingSection });
const Automations = dynamic(() => import("./automation-settings").then(m => m.AutomationSettings), { loading: LoadingSection });

export function AccountSettingsDialog({ onClose, returnTo }: { onClose: () => void; returnTo: string }) {
  const t = useT();
  const [section, setSection] = useState<SettingsSection>("profile");
  // Keep unsaved form values in this dialog only. Other sections own live
  // subscriptions or polling, so unmount them when the user leaves.
  const [modelsVisited, setModelsVisited] = useState(false);
  function select(id: SettingsSection) {
    if (id === "models") setModelsVisited(true);
    setSection(id);
  }
  const panels = {
    profile: <Profile />, memory: <Memory />, models: <Models requestedReturn={returnTo} onReturn={onClose} />,
    connectors: <Connections returnTo={returnTo} />, sandbox: <Sandbox />, skills: <Skills />, automations: <Automations />,
  };

  return createPortal(<Dialog className="account-settings-dialog" isOpen purpose="form" padding={0}
    width="min(900px, calc(100vw - 24px))" maxHeight="calc(100dvh - 24px)"
    aria-labelledby="account-settings-title" onOpenChange={open => { if (!open) onClose(); }}>
    <div className="account-settings-frame">
      <header className="account-settings-bar">
        <h2 id="account-settings-title">{t("设置")}</h2>
        <ActionButton label={t("关闭")} isIconOnly icon={<X size={18} />} variant="ghost" type="button" onClick={onClose} />
      </header>
      <aside className="account-settings-nav">
        <SettingsNavigation active={section} onSelect={select} />
        <div className="account-settings-picker"><Selector label={t("设置")} isLabelHidden value={section}
          options={settingsSections.map(({ id, label }) => ({ value: id, label: t(label) }))}
          onChange={id => { const selected = settingsSections.find(item => item.id === id); if (selected) select(selected.id); }} /></div>
        <LanguageSelect compact />
      </aside>
      {settingsSections.map(({ id, label }) => {
        if (id !== section && id !== "profile" && !(id === "models" && modelsVisited)) return null;
        return <section key={id} hidden={id !== section} className="settings-main account-settings-content"
          aria-label={t(label)}>{panels[id]}</section>;
      })}
    </div>
  </Dialog>, document.body);
}
