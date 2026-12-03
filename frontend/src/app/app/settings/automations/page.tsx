import { SettingsShell } from "@/components/settings-shell";
import { AutomationSettings } from "@/components/automation-settings";

export default function Page() {
  return <SettingsShell active="automations"><AutomationSettings /></SettingsShell>;
}
