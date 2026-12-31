import type { GlyphArtProps } from "./types";

/** Keep the counters open at menu size, especially the space between the links and the clock hands. */
export function SystemArt({ kind, compact, paint, gradient }: GlyphArtProps) {
  switch (kind) {
    case "profile": return <>
      <circle data-glyph-part="head" cx="12" cy="7" r={compact ? 4.35 : 4.1} fill={gradient} />
      <path d="M4 19.3c.6-3.6 3.9-5.5 8-5.5s7.4 1.9 8 5.5c.2 1.2-.6 1.9-1.9 1.9H5.9c-1.3 0-2.1-.7-1.9-1.9Z" fill={gradient} />
    </>;
    case "memory": return <>
      <path d="M4 19V6.1a3.4 3.4 0 0 1 3.4-3.4h10.2a2.2 2.2 0 0 1 2.2 2.2v11.8H6.3A2.3 2.3 0 0 0 4 19Z" fill={gradient} />
      <path d="M19.8 16.7v4.6H6.3a2.3 2.3 0 0 1 0-4.6Z" fill={paint.paper} />
      <path data-glyph-part="bookmark" d="M9.2 2.7v8.1L12 8.9l2.8 1.9V2.7" fill={paint.light} />
    </>;
    case "connections": return <>
      <g transform="rotate(-45 12 12)">
        <path d="M9.6 16.6h-4a4.6 4.6 0 0 1 0-9.2h4" fill={gradient} />
        <path d="M14.4 7.4h4a4.6 4.6 0 0 1 0 9.2h-4" fill={gradient} />
        <path d="M7.6 12h8.8" />
      </g>
    </>;
    case "automation": return <>
      <path d="M20.8 8.4A9.5 9.5 0 1 0 21.4 13" fill={gradient} />
      <path d="M20.8 3.8v4.6h-4.6" />
      <path data-glyph-part="hands" d="M12 6.9V12l3.6 2.2" />
    </>;
    case "agent": return <>
      <path d="M12 6V2.5M10.5 2.5h3" />
      <rect x="2.5" y="6" width="19" height="14.5" rx="5.6" fill={gradient} />
      <path data-glyph-part="gaze" d="M8.5 12v2.6m7-2.6v2.6" strokeWidth={compact ? 2.6 : 2.25} />
    </>;
    case "compass": return <>
      <circle cx="12" cy="12" r="9.6" fill={gradient} />
      <path d="m16.6 7.4-2.8 6.4-6.4 2.8 2.8-6.4Z" fill={paint.paper} />
      <path d="m16.6 7.4-2.8 6.4-3.6-3.6Z" fill={paint.ink} stroke="none" />
    </>;
    case "publish": return <>
      <path d="M5.3 12.2H4.1c-.9 0-1.5.6-1.5 1.6v3.9c0 2.2 1.2 3.4 3.4 3.4h12c2.2 0 3.4-1.2 3.4-3.4v-3.9c0-1-.6-1.6-1.5-1.6h-1.2" fill={gradient} />
      <path data-glyph-part="upload" d="M12 15.6V2.9m-5 5 5-5 5 5" />
    </>;
    case "onboarding": return <>
      <path d="M4.8 21.5V4.2" />
      <path data-glyph-part="flag" d="M4.8 4.2c6.6-4.9 9.4 3.9 15.1-.4v10c-5.7 4.3-8.5-4.5-15.1.4Z" fill={gradient} />
    </>;
    default: return null;
  }
}
