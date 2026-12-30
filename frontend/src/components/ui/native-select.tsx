import type { ComponentProps } from "react";
import { ChevronDown } from "@/components/action-icons";

// shadcn/ui Native Select (MIT), with the registry's utility styles mapped to
// Lester's design tokens. Keep native form and mobile picker semantics.
export function NativeSelect({ className, size = "default", ...props }:
  Omit<ComponentProps<"select">, "size"> & { size?: "sm" | "default" }) {
  return <div data-slot="native-select-wrapper">
    <select className={className} {...props} data-slot="native-select" data-size={size} />
    <ChevronDown data-slot="native-select-icon" aria-hidden="true" />
  </div>;
}
