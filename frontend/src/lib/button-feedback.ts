const controls = [
  "button", "summary", '[role="button"]', '[role="tab"]', '[role="menuitem"]',
  "a.astryx-button", "a.site-button", "a.auth-provider-button",
].join(",");

// Use the committed click so touch scrolling, drag cancellation and keyboard
// activation keep their native behavior. Astryx already owns the press itself.
export function installButtonFeedback() {
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference) and (forced-colors: none)");
  function release(event: MouseEvent) {
    if (!event.isTrusted || event.button !== 0 || !motion.matches || !(event.target instanceof Element)) return;
    const button = event.target.closest(controls);
    if (!button || button.closest(':disabled, [aria-disabled="true"], [inert]') ||
        button.matches('[aria-busy="true"]') || event.target.closest("input, textarea, select, [contenteditable=true]")) return;

    if (button.hasAttribute("data-lester-release")) {
      // Replay rapid presses in place, without resetting styles or measuring layout.
      for (const animation of button.getAnimations()) {
        if (animation instanceof CSSAnimation && animation.animationName === "lester-release") {
          animation.currentTime = 0;
          return;
        }
      }
    }
    button.setAttribute("data-lester-release", "");
  }

  function clear(event: AnimationEvent) {
    if (event.animationName === "lester-release" && event.target instanceof Element) {
      event.target.removeAttribute("data-lester-release");
    }
  }

  document.addEventListener("click", release, true);
  document.addEventListener("animationend", clear, true);
  document.addEventListener("animationcancel", clear, true);
  return () => {
    document.removeEventListener("click", release, true);
    document.removeEventListener("animationend", clear, true);
    document.removeEventListener("animationcancel", clear, true);
  };
}
