"use client";

import { useId, type SVGProps } from "react";
import { FileArt } from "./glyph-art/file-art";
import { SiteArt } from "./glyph-art/site";
import { CloudArt } from "./glyph-art/cloud-art";
import { ProjectContentArt } from "./glyph-art/project-content";
import { WorkArt } from "./glyph-art/work-art";
import { SystemArt } from "./glyph-art/system-art";
import { glyphFamilies, glyphPaint } from "./glyph-art/palette";
import type { GlyphArtProps, ProductGlyphKind } from "./glyph-art/types";
export type { ProductGlyphKind } from "./glyph-art/types";

/** Compact silhouettes share the same keylines as the larger, two-tone illustrations. */
export function ProductGlyph({ kind, open, size = 24, className = "", appearance = "color", style, strokeWidth, stroke, ...props }: Omit<SVGProps<SVGSVGElement>, "children"> & { kind: ProductGlyphKind; open?: boolean; size?: number; appearance?: "color" | "monochrome" | "navigation" }) {
  const instance = useId();
  const prefix = `pg-${kind}-${instance.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const compact = size <= 20;
  const inherited = appearance === "monochrome" || stroke && stroke !== "none" ? stroke || "currentColor" : undefined;
  const paint = glyphPaint(kind, inherited, appearance === "navigation");
  const art: GlyphArtProps = { kind, open, compact, paint, gradient: `url(#${prefix})` };
  return <svg className={`product-glyph ${className}`.trim()} data-product-glyph={kind} data-glyph-family={glyphFamilies[kind]}
    data-glyph-appearance={inherited ? "monochrome" : appearance} data-optical-size={compact ? "compact" : "regular"}
    width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={paint.ink}
    style={{ strokeWidth: strokeWidth ?? (compact ? "var(--lester-icon-stroke-width-small)" : "var(--lester-icon-stroke-width)"), ...style }}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
    <defs>
      <linearGradient id={prefix} x1="5" y1="2" x2="16" y2="22" gradientUnits="userSpaceOnUse">
        <stop stopColor={paint.paper} /><stop offset="1" stopColor={paint.light} />
      </linearGradient>
    </defs>
    <CloudArt {...art} /><FileArt {...art} /><SiteArt {...art} /><ProjectContentArt {...art} /><WorkArt {...art} /><SystemArt {...art} />
  </svg>;
}

export function AgentGlyph({ slug, size = 32 }: { slug: string; size?: number }) {
  if (slug === "lester") return <ProductGlyph kind="computer" size={size} />;
  const kind: ProductGlyphKind = slug === "agent-designer" ? "designer" : slug === "franklin" ? "compass" : slug === "michael" ? "strategy" : slug === "trevor" ? "bolt" : "agent";
  return <ProductGlyph kind={kind} size={size} />;
}

export function SkillGlyph({ slug, size = 28 }: { slug: string; size?: number }) {
  const kind: ProductGlyphKind = slug === "code-review" ? "review" : slug === "project-planner" ? "project" : slug === "data-explorer" ? "analysis" : slug === "conversation-reader" ? "conversation" : "skill";
  return <ProductGlyph kind={kind} size={size} />;
}
