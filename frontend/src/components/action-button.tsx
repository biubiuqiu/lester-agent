"use client";

import { useId, type ComponentPropsWithRef } from "react";
import { Button, type ButtonProps } from "@astryxdesign/core/Button";

// Lester forms and focus restoration both use the native disabled state.
export function ActionButton(props: ButtonProps) {
  const nativeState = { disabled: props.isDisabled };
  return <Button {...props} {...nativeState} />;
}

// Composite actions (file rows, menu options and tabs) take their accessible
// name from their translated content unless the caller supplies one.
export function ContentButton({
  children, className, disabled, type = "submit", "aria-label": label,
  "aria-labelledby": labelledBy, ...props
}: ComponentPropsWithRef<"button">) {
  const contentId = useId();
  const name = label ?? (typeof children === "string" ? children : undefined);
  return <ActionButton {...props} label={name ?? ""} isDisabled={disabled} type={type}
    className={["lester-content-button", className].filter(Boolean).join(" ")}
    variant="ghost" aria-labelledby={labelledBy ?? (name ? undefined : contentId)}>
    {name || labelledBy ? children : <span id={contentId} className="button-accessible-content">{children}</span>}
  </ActionButton>;
}
