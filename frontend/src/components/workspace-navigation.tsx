"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { Conversation, Project, UserProfile } from "@/lib/api";
import { viewStateEpoch } from "@/lib/conversation-view-state";

// Only bridge an explicit in-app navigation. Never hydrate chat, permissions,
// drafts or account requests from the previous route's navigation labels.
type Rail = { user: UserProfile; projects: Project[]; conversations: Conversation[] };
type Transition = Rail & { from: string; to: string; epoch: number };
const Context = createContext<{
  pending: Transition | null;
  setPending: (next: Transition | null) => void;
} | null>(null);

export function WorkspaceNavigation({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Transition | null>(null);
  const pathname = usePathname();
  if (pending && pathname !== pending.from && pathname !== pending.to) setPending(null);
  useEffect(() => {
    if (!pending) return;
    // Bound the lifetime even if the user cancels a route change.
    const timer = setTimeout(() => setPending(null), 15000);
    return () => clearTimeout(timer);
  }, [pending]);
  return <Context.Provider value={{ pending, setPending }}>{children}</Context.Provider>;
}

export function useWorkspaceNavigation(loading: boolean) {
  const pathname = usePathname();
  const context = useContext(Context);
  const pending = context?.pending;
  const setPending = context?.setPending;
  const arriving = pending?.to === pathname;
  useEffect(() => {
    if (arriving && !loading) setPending?.(null);
  }, [arriving, loading, setPending]);
  return {
    rail: loading && pending && arriving && pending.epoch === viewStateEpoch() ? pending : null,
    prepare(to: string, rail: Rail) {
      if (to !== pathname) setPending?.({ ...rail, from: pathname, to, epoch: viewStateEpoch() });
    },
  };
}
