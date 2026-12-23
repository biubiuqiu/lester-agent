import type { CSSProperties, ReactNode } from "react";

// Decorative when adjacent to text or inside an already named control.
// A stand-alone indicator needs a label, e.g. a running task in the rail.
export function ActivityMark({ size = 16, className = "", label }: {
  size?: number;
  className?: string;
  label?: string;
}) {
  return <span className={`activity-mark ${className}`.trim()} style={{ "--activity-size": `${size}px` } as CSSProperties}
    role={label ? "img" : undefined} aria-label={label} title={label} aria-hidden={label ? undefined : true}>
    <span /><span /><span />
  </span>;
}

export function LoadingStatus({ label, className = "" }: { label: string; className?: string }) {
  return <span className={`loading-status ${className}`.trim()} role="status"><ActivityMark />{label}</span>;
}

// The original content still sets the size and accessible name while pending.
export function PendingSlot({ children }: { children: ReactNode }) {
  return <span className="pending-slot">
    <span className="pending-original">{children}</span>
    <ActivityMark />
  </span>;
}
