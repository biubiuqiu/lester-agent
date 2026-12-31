"use client";

import { useId, type ComponentPropsWithRef } from "react";
import { Button, type ButtonProps } from "@astryxdesign/core/Button";
import { PendingSlot } from "./activity-mark";

type PendingProps = { isLoading?: boolean; loadingLabel?: string };

// Lester forms and focus restoration both use the native disabled state.
export function ActionButton({ isLoading, loadingLabel, ...props }: ButtonProps & PendingProps) {
  const nativeState = {
    disabled: isLoading || props.isDisabled,
    "data-icon-only": props.isIconOnly || undefined,
    "data-variant": props.variant,
  };
  if (!isLoading) return <Button {...props} {...nativeState} />;

  // Leave the label visible when there is an icon to replace. Native disabled
  // blocks repeat submissions even during the short delay before the swap.
  const slot = props.icon
    ? { icon: <PendingSlot>{props.icon}</PendingSlot> }
    : props.endContent
      ? { endContent: <PendingSlot>{props.endContent}</PendingSlot> }
      // Astryx uses label as the accessible name when children customize the
      // visible content. Keep the caller’s more specific name during the swap.
      : {
          label: props["aria-label"] ?? props.label,
          children: <PendingSlot>{props.children ?? props.label}</PendingSlot>,
        };
  return <Button {...props} {...nativeState} {...slot} aria-busy="true"
    aria-description={loadingLabel ?? props["aria-description"]} />;
}

// Composite actions (file rows, menu options and tabs) take their accessible
// name from their translated content unless the caller supplies one.
export function ContentButton({
  children, className, disabled, type = "submit", "aria-label": label,
  "aria-labelledby": labelledBy, ...props
}: ComponentPropsWithRef<"button"> & PendingProps) {
  const contentId = useId();
  const name = label ?? (typeof children === "string" ? children : undefined);
  return <ActionButton {...props} label={name ?? ""} isDisabled={disabled} type={type}
    className={["lester-content-button", className].filter(Boolean).join(" ")}
    variant="ghost" aria-labelledby={labelledBy ?? (name ? undefined : contentId)}>
    {name || labelledBy ? children : <span id={contentId} className="button-accessible-content">{children}</span>}
  </ActionButton>;
}
