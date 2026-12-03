import { SettingsShell } from "@/components/settings-shell";
import { ProfileSettings } from "@/components/profile-settings";

export default function Page() {
  return <SettingsShell active="profile"><ProfileSettings /></SettingsShell>;
}
