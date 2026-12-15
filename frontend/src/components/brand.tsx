"use client";

import { useId } from "react";
import { BrandMarkArt } from "./brand-mark-art";

export function BrandMark({ className = "", writing = false }: { className?: string; writing?: boolean }) {
  const prefix = `lester-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return <BrandMarkArt prefix={prefix} writing={writing} className={`brand-mark${writing ? " lester-writing" : ""} ${className}`.trim()} />;
}

export function Brand() {
  return <div className="brand"><BrandMark /><strong>Lester</strong></div>;
}
