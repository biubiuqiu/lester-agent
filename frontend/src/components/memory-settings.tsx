"use client";

import { usePersonalAssistantDock } from "@/components/personal-assistant-dock";

export function MemorySettings() {
  const dock = usePersonalAssistantDock();
  return <><div className="personal-memory-settings-host" ref={dock?.registerMemoryHost} /></>;
}
