import { SettingsShell } from "@/components/settings-shell";
import { SkillMarketplace } from "@/components/skill-marketplace";

export default function Page() {
  return <SettingsShell active="skills"><SkillMarketplace /></SettingsShell>;
}
