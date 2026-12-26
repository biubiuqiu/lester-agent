import { WorkspaceNavigation } from "@/components/workspace-navigation";
import { PersonalAssistantDock } from "@/components/personal-assistant-dock";
import "../app-connections.css";
import { GuideProvider } from "@/components/user-guide";

import { AuthSessionKeeper } from "@/components/auth-session-keeper";
import { SpeechProvider } from "@/components/speech-provider";
import "../speech-input.css";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <GuideProvider><AuthSessionKeeper /><SpeechProvider><PersonalAssistantDock><WorkspaceNavigation>{children}</WorkspaceNavigation></PersonalAssistantDock></SpeechProvider></GuideProvider>;
}
