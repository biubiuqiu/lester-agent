"use client";

import { useLayoutEffect, useRef } from "react";

// Move the real form during the first request. Never copy the draft, change
// focus, or wait for an animation before accepting the server's response.
export function useComposerDock(busy: boolean) {
  const form = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    const element = form.current;
    const home = element?.closest(".new-chat-home");
    if (!busy || !element || !home) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reset = () => element.style.removeProperty("--dock-travel");
    const measure = () => {
      if (reduce.matches) return reset();
      // offsetTop is in layout coordinates and ignores any in-flight transition.
      const bottom = element.offsetTop + element.offsetHeight;
      const gap = home.clientHeight - bottom - 20;
      element.style.setProperty("--dock-travel", `translateY(${Math.max(0, gap)}px)`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(home);
    observer.observe(element);
    reduce.addEventListener("change", measure);
    return () => {
      observer.disconnect();
      reduce.removeEventListener("change", measure);
      reset();
    };
  }, [busy]);
  return form;
}
