"use client";

import { useLayoutEffect, useRef } from "react";
import { readView, updateView } from "@/lib/conversation-view-state";

export function useConversationScroll(key: string, revision: string) {
  const thread = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const following = useRef(readView(key).thread.following);
  const restoreTop = useRef<number | null>(null);
  const previousRevision = useRef(revision);
  useLayoutEffect(() => {
    const node = thread.current;
    if (!node) return;
    const saved = readView(key).thread;
    following.current = saved.following;
    node.scrollTop = saved.following ? node.scrollHeight : saved.top;
    const save = () => updateView(key, { thread: { top: node.scrollTop, following: following.current } });
    // ChatLayout measures streamed content after the first layout. Restore the
    // reader's saved position after that initial automatic scroll. A deliberate
    // upward scroll then releases Astryx's follow lock for subsequent updates.
    restoreTop.current = saved.following ? null : saved.top;
    let restoreFrame = 0;
    const releaseRestore = () => {
      restoreTop.current = null;
      cancelAnimationFrame(restoreFrame);
      restoreFrame = 0;
    };
    // A disclosure grows the transcript just like a streamed reply. Keep
    // the row the reader opened in place, including nested tool arguments.
    const preserveDisclosure = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest(".tool-progress-note :is(summary, [aria-expanded])")) return;
      restoreTop.current = node.scrollTop;
      following.current = false;
    };
    const onScroll = () => {
      if (restoreTop.current !== null && node.scrollTop > restoreTop.current + 1) {
        if (!restoreFrame) restoreFrame = requestAnimationFrame(() => {
          if (restoreTop.current !== null) node.scrollTop = restoreTop.current;
          releaseRestore();
        });
        return;
      }
      following.current = node.scrollHeight - node.clientHeight - node.scrollTop < 64;
    };
    const observer = new ResizeObserver(() => {
      if (following.current) node.scrollTop = node.scrollHeight;
    });
    if (content.current) observer.observe(content.current);
    observer.observe(node);
    const gestures = ["wheel", "pointerdown", "touchstart", "keydown"] as const;
    gestures.forEach(name => node.addEventListener(name, releaseRestore, { capture: true, passive: true }));
    node.addEventListener("click", preserveDisclosure, true);
    node.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      releaseRestore();
      gestures.forEach(name => node.removeEventListener(name, releaseRestore, true));
      save();
      observer.disconnect();
      node.removeEventListener("click", preserveDisclosure, true);
      node.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
    };
  }, [key]);
  useLayoutEffect(() => {
    if (revision === previousRevision.current) return;
    previousRevision.current = revision;
    const node = thread.current;
    if (following.current && node) node.scrollTop = node.scrollHeight;
  }, [revision]);
  const jump = () => {
    restoreTop.current = null;
    following.current = true;
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  };
  return { thread, content, jump };
}
