import type { GlyphArtProps } from "./types";

export function WorkArt({ kind, compact, paint, gradient }: GlyphArtProps) {
  switch (kind) {
    case "model": return <>
      <path d="m3 13.9 8.1-4.1a2 2 0 0 1 1.8 0l8.1 4.1a1.1 1.1 0 0 1 0 2l-8.1 4.5a2 2 0 0 1-1.8 0L3 15.9a1.1 1.1 0 0 1 0-2Z" fill={paint.light} />
      <path data-glyph-part="layer" d="m3 7.8 8.1-4.3a2 2 0 0 1 1.8 0L21 7.8a1.1 1.1 0 0 1 0 2l-8.1 4.3a2 2 0 0 1-1.8 0L3 9.8a1.1 1.1 0 0 1 0-2Z" fill={gradient} />
    </>;
    case "skill": return <>
      <path d="M4.8 6.2h3a2.9 2.9 0 1 1 5.4 0h3A1.8 1.8 0 0 1 18 8v3a2.9 2.9 0 1 1 0 5.4v2.8a1.8 1.8 0 0 1-1.8 1.8H13a2.8 2.8 0 1 0-5.2 0h-3A1.8 1.8 0 0 1 3 19.2V8a1.8 1.8 0 0 1 1.8-1.8Z" fill={gradient} />
    </>;
    case "analysis": return <>
      <rect x="3" y="11" width="4" height="9.5" rx="1.6" fill={paint.light} />
      <rect x="10" y="3.5" width="4" height="17" rx="1.6" fill={gradient} />
      <rect x="17" y="7.5" width="4" height="13" rx="1.6" fill={paint.main} />
    </>;
    case "code": return <>
      <path d="M7.3 6.6 2 12l5.3 5.4m9.4-10.8L22 12l-5.3 5.4" />
      <path d="m12.8 3.8-4 15.9a1.1 1.1 0 0 0 2.2.5l4-15.9a1.1 1.1 0 0 0-2.2-.5Z" fill={paint.main} stroke="none" />
    </>;
    case "review": return <>
      <path d="m15 15 6 6" strokeWidth={compact ? 2.4 : 2.1} />
      <circle cx="10" cy="10" r="7.4" fill={gradient} />
      <path d={compact ? "M6.9 8.1h6.2m-6.2 3.8h4" : "M6.8 8.4h6.4m-6.4 3.2h4"} />
    </>;
    case "designer": return <>
      <path d="m3 21 2.6-12 8.2-3.4 4.6 4.6-3.4 8.2Z" fill={gradient} />
      <path d="m3 21 5.6-5.6" />
      <circle cx="10" cy="14" r="2.1" fill={paint.paper} />
      <path d="m12.9 4.9 7 7 1.3-1.3a2.4 2.4 0 0 0 0-3.4l-3.6-3.6a2.4 2.4 0 0 0-3.4 0Z" fill={paint.light} />
    </>;
    case "strategy": return <>
      <path d="M5.8 14.8v-2.9h12.4v2.9M12 9v2.9" />
      <rect x="8.7" y="2.8" width="6.6" height="6" rx="1.9" fill={paint.light} />
      <rect x="2.5" y="15" width="6.6" height="6" rx="1.9" fill={gradient} />
      <rect x="14.9" y="15" width="6.6" height="6" rx="1.9" fill={gradient} />
    </>;
    case "bolt": return <>
      <path d="M13 2.4c.6-.7 1.7-.2 1.5.7l-1.1 6.5h5.9c.9 0 1.3.9.8 1.5L11 21.6c-.6.7-1.7.2-1.5-.7l1.1-6.5H4.7c-.9 0-1.3-.9-.8-1.5Z" fill={gradient} />
    </>;
    default: return null;
  }
}
