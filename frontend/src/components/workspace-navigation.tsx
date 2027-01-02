"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from "react";
import { usePathname } from "next/navigation";
import type { Conversation, Project, UserProfile } from "@/lib/api";
import { viewStateEpoch } from "@/lib/conversation-view-state";

// Only bridge an explicit in-app navigation. Never hydrate chat, permissions,
// drafts or account requests from the previous route's navigation labels.
type Rail = { user: UserProfile; projects: Project[]; conversations: Conversation[] };
type Transition = Rail & { from: string; to: string; epoch: number; firstSend: boolean };
type Groups = Record<string, boolean>;
type Tree = { scope: string; collapsed: Groups; showAll: Groups };
type TreePosition = { scope: string; top: number };
const Context = createContext<{
  tree: Tree | null;
  setTree: Dispatch<SetStateAction<Tree | null>>;
  position: RefObject<TreePosition | null>;
  pending: Transition | null;
  setPending: (next: Transition | null) => void;
} | null>(null);

export function WorkspaceNavigation({ children }: { children: ReactNode }) {
  const [tree, setTree] = useState<Tree | null>(null);
  const position = useRef<TreePosition | null>(null);
  const [pending, setPending] = useState<Transition | null>(null);
  const pathname = usePathname();
  if (pending && pathname !== pending.from && pathname !== pending.to) setPending(null);
  useEffect(() => {
    if (!pending) return;
    // Bound the lifetime even if the user cancels a route change.
    const timer = setTimeout(() => setPending(null), 15000);
    return () => clearTimeout(timer);
  }, [pending]);
  return <Context.Provider value={{ pending, setPending, tree, setTree, position }}>{children}</Context.Provider>;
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
    prepare(to: string, rail: Rail, firstSend = false) {
      if (to !== pathname) setPending?.({ ...rail, from: pathname, to, epoch: viewStateEpoch(), firstSend });
    },
  };
}

// Project disclosure belongs to this tab's workspace, not the keyed chat pane.
// Keep search expansion and scroll separate from the unfiltered project tree.
export function useProjectTree(owner: string, searching: boolean) {
  const context = useContext(Context);
  if (!context) throw new Error("Project tree requires WorkspaceNavigation");
  const { tree, setTree, position } = context;
  const scope = `${viewStateEpoch()}:${owner}`;
  const viewport = useRef<HTMLDivElement>(null);
  const update = (field: "collapsed" | "showAll") => (change: (prev: Groups) => Groups) => {
    setTree(previous => {
      const current = previous?.scope === scope ? previous : { scope, collapsed: {}, showAll: {} };
      return { ...current, [field]: change(current[field]) };
    });
  };
  useLayoutEffect(() => {
    const node = viewport.current;
    if (!node) return;
    if (searching) { node.scrollTop = 0; return; }
    // A closed mobile drawer has no scrollable geometry until opened.
    const restore = () => {
      if (!node.clientHeight) return false;
      if (position.current?.scope === scope) node.scrollTop = position.current.top;
      return true;
    };
    const save = () => {
      if (node.clientHeight) position.current = { scope, top: node.scrollTop };
    };
    const observer = new ResizeObserver(() => { if (restore()) observer.disconnect(); });
    if (!restore()) observer.observe(node);
    node.addEventListener("scroll", save, { passive: true });
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", save);
    };
  }, [position, scope, searching]);
  return {
    viewport,
    collapsed: tree?.scope === scope ? tree.collapsed : {},
    showAll: tree?.scope === scope ? tree.showAll : {},
    setCollapsed: update("collapsed"),
    setShowAll: update("showAll"),
  };
}
