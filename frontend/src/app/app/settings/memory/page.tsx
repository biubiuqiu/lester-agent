import { SettingsShell } from "@/components/settings-shell";
import { MemorySettings } from "@/components/memory-settings";

export default function Page() {
  return <SettingsShell active="memory"><MemorySettings /></SettingsShell>;
}
