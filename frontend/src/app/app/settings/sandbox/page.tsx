import { SettingsShell } from "@/components/settings-shell";
import { SandboxSettings } from "@/components/sandbox-settings";

export default function Page() {
  return <SettingsShell active="sandbox"><SandboxSettings /></SettingsShell>;
}
