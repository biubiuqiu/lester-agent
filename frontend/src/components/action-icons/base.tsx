import type { ReactElement, SVGProps } from "react";

type ActionIconProps = Omit<SVGProps<SVGSVGElement>, "children"> & { size?: number | string };

/** A 24-unit pen drawing. The control owns its label and colours, including forced colours. */
export function actionIcon(name: string, drawing: ReactElement) {
  const kind = name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  function ActionIcon({ size = 24, className = "", strokeWidth, ...props }: ActionIconProps) {
    const weight = size === "1em" || Number(size) <= 20 ? "var(--lester-icon-stroke-width-small, 1.8)" : "var(--lester-icon-stroke-width, 1.7)";
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth ?? weight} strokeLinejoin="round" strokeLinecap="round"
      className={`action-icon ${className}`.trim()} data-action-icon={kind}
      aria-hidden={props["aria-label"] || props["aria-labelledby"] ? undefined : true} focusable="false" {...props}>
      {drawing}
    </svg>;
  }
  ActionIcon.displayName = name;
  return ActionIcon;
}
