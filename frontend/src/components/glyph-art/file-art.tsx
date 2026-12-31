import type { GlyphArtProps } from "./types";

/** Use the outer silhouette first. Small tabs lose the fine print, never the format cue. */
export function FileArt({ kind, compact, paint, gradient }: GlyphArtProps) {
  switch (kind) {
    case "spreadsheet": return <>
      <rect x="2.4" y="3.4" width="19.2" height="17.2" rx="3.2" fill={gradient} />
      <path d="M2.4 9V6.6a3.2 3.2 0 0 1 3.2-3.2h12.8a3.2 3.2 0 0 1 3.2 3.2V9Z" fill={paint.main} />
      <path d="M9 9.2v11.2M2.8 14.8h18.4" />
      {!compact && <path d="M15.3 9.2v11.1" strokeWidth="1.4" />}
    </>;
    case "markdown": return <>
      <rect x="1.6" y="4.4" width="20.8" height="15.2" rx="3.2" fill={gradient} />
      <path d="M5.6 15.4V8.6l3.2 4.1L12 8.6v6.8M17.1 8.6v6.6m-2.2-2.4 2.2 2.6 2.2-2.6" strokeWidth={compact ? 1.95 : 1.75} />
    </>;
    case "pdf": return <>
      <path d="M5 5.4a3 3 0 0 1 3-3h5.7L20 8.6v10a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3Z" fill={gradient} />
      <path d="M13.7 2.7v4.1c0 1 .8 1.8 1.8 1.8h4.2" fill={paint.light} />
      <rect x="1.9" y="10.6" width="16.2" height="8.7" rx="2" stroke="none" fill={paint.ink} />
      <path d="M4.6 17v-4h1.2c1.9 0 1.9 2.3 0 2.3H4.6m4.5-2.3v4h.8c2.5 0 2.5-4 0-4Zm4.6 4v-4h2m-2 2h1.4" strokeWidth={compact ? 1.15 : 1.05} stroke={paint.paper} />
    </>;
    case "slides": return <>
      <path d="M12 16.4v3.2m-5 2.1 5-2.1 5 2.1" />
      <rect x="3.1" y="3.8" width="17.8" height="12.9" rx="2.6" fill={gradient} />
      <path d="M2.1 3.6h19.8" strokeWidth="2.35" />
      <path d="m7.1 12.4 3.2-3.1 2.6 2.1 4-4" />
    </>;
    case "archive": return <>
      <path d="M3.7 7.3h16.6v10.1a3.3 3.3 0 0 1-3.3 3.3H7a3.3 3.3 0 0 1-3.3-3.3Z" fill={gradient} />
      <rect x="2.1" y="3.2" width="19.8" height="5.8" rx="1.9" fill={paint.light} />
      <path d="M9 13.5h6" strokeWidth="2" />
      {!compact && <path d="M10 3.6v5m4-5v5" strokeWidth="1.4" />}
    </>;
    case "audio": return <>
      <path d="M8.6 16.7V7.3a2 2 0 0 1 1.5-2l9.2-2.5a1.1 1.1 0 0 1 1.4 1.1v10" fill="none" />
      <path d="M8.6 10.1 20.7 7V3.9a1.1 1.1 0 0 0-1.4-1.1l-9.2 2.5a2 2 0 0 0-1.5 2Z" fill={gradient} />
      <ellipse cx="5.4" cy="18.1" rx="3.2" ry="2.9" fill={paint.light} />
      <ellipse cx="17.5" cy="15.2" rx="3.2" ry="2.9" fill={paint.light} />
    </>;
    case "video": return <>
      <rect x="2" y="4" width="20" height="16" rx="3.6" fill={gradient} />
      <path d="M9.5 8.7c0-.7.6-1 1.3-.6l5.3 3.1c.7.4.7 1.2 0 1.6l-5.3 3.1c-.7.4-1.3.1-1.3-.6Z" fill={paint.ink} stroke="none" />
      {!compact && <path d="M5.2 8v.6m0 3.1v.6m0 3.1v.6M18.8 8v.6m0 3.1v.6m0 3.1v.6" strokeWidth="1.35" />}
    </>;
    case "database": return <>
      <path d="M3.5 6v12c0 4.8 17 4.8 17 0V6Z" fill={gradient} />
      <ellipse cx="12" cy="6" rx="8.5" ry="3.6" fill={paint.light} />
      <path d="M3.5 11.8c0 4.8 17 4.8 17 0" />
    </>;
    case "config": return <>
      <rect x="2.6" y="2.6" width="18.8" height="18.8" rx="4" fill={gradient} />
      <path d="M6.8 8.5h10.4M6.8 15.5h10.4" />
      <circle cx="10" cy="8.5" r="2.1" fill={paint.paper} />
      <circle cx="14" cy="15.5" r="2.1" fill={paint.paper} />
    </>;
    case "word": return <>
      <rect x="4" y="2.4" width="16" height="19.2" rx="2.9" fill={gradient} />
      <path d="M8.1 7.2h7.8M8.1 11.5h7.8M8.1 15.8h4.8" />
    </>;
    case "vector": return <>
      <path d="m5.4 15.1-3-12.7 12.7 3 3.5 8.1-5.1 5.1Z" fill={gradient} />
      <path d="m2.8 2.8 5.7 5.7" />
      <circle cx="10" cy="10" r="2.1" fill={paint.paper} />
      <path d="m12.8 19.4 6.6-6.6 2.5 2.6-6.5 6.5Z" fill={paint.light} />
    </>;
    case "typeface": return <>
      <rect x="2.3" y="2.5" width="19.4" height="19" rx="3.7" fill={gradient} />
      <path d="M7 17.4 11.4 7a.65.65 0 0 1 1.2 0L17 17.4M8.8 14h6.4" />
    </>;
    default: return null;
  }
}
