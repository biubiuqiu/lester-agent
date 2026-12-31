import type { GlyphArtProps } from "./types";

/** Projects have a recessed front sleeve. Files use a plain tab that opens when expanded. */
export function CloudArt({ kind, compact, paint, gradient, open }: GlyphArtProps) {
  switch (kind) {
    case "project":
    case "personal-project":
    case "folder":
      return <>
        <path d={`M2.2 6.5a2.8 2.8 0 0 1 2.8-2.8h3.5c1.9 0 2.5 2.7 4.6 2.7H19a2.8 2.8 0 0 1 2.8 2.8${open ? "v1.5L16 19H2.2" : "v8.3a2.8 2.8 0 0 1-2.8 2.8H5a2.8 2.8 0 0 1-2.8-2.8"}Z`}
          fill={kind === "folder" && !open ? gradient : paint.light} />
        {open ? <path data-part="flap" d="m2.4 18 2.4-6.1A2.7 2.7 0 0 1 7.3 10h13.8c1.1 0 1.7.9 1.4 1.9l-2 6.4a2.9 2.9 0 0 1-2.7 2H4c-1.2 0-2-.9-1.6-2.3Z" fill={gradient} />
          : kind !== "folder" && <path data-glyph-part="sleeve" d="M2.2 11h19.6v6.5a2.8 2.8 0 0 1-2.8 2.8H5a2.8 2.8 0 0 1-2.8-2.8Z" fill={gradient} />}
        {kind === "personal-project" && <path d="m9.2 15.7 2.8-2.5 2.8 2.5v2.5H9.2Z" fill={paint.ink} stroke="none" />}
      </>;
    case "terminal": return <>
      <rect x="2.1" y="3.8" width="19.8" height="16.4" rx="3.6" fill={paint.main} />
      <g stroke={paint.paper} strokeWidth={compact ? 2.15 : 1.85}>
        <path d="m6.5 8.8 3.6 3.2-3.6 3.2" />
        <path data-part="cursor" d="M12.8 15.2h4.7" />
      </g>
    </>;
    case "computer": return <>
      <path d="M12 17v3.6m-4.2 0h8.4" />
      <rect data-glyph-part="screen" x="2" y="3.4" width="20" height="13.6" rx="3.1" fill={gradient} />
      {!compact && <path d="M8.7 9v1m6.6-1v1m-5 2.5a3.1 3.1 0 0 0 3.4 0" />}
    </>;
    case "conversation": return <>
      <path d="M2.2 10.9c0-5.2 4.2-8 9.8-8s9.8 2.8 9.8 8-4 8.2-9.8 8.2c-.9 0-1.6 0-2.5-.2-1.3 1.2-3.4 2-5.6 2.1.9-1.3 1.3-2.7 1.2-4.1-1.9-1.5-2.9-3.4-2.9-6Z" fill={gradient} />
      <path data-glyph-part="line" d={compact ? "M8 11.1h8" : "M7.8 9.2h8.4m-8.4 3.6h5.1"} />
    </>;
    case "image": return <>
      <rect x="2.5" y="3.4" width="19" height="17.2" rx="3.5" fill={gradient} />
      <circle cx="8" cy="8.8" r="1.8" fill={paint.ink} stroke="none" />
      <path d="m3 18 3.5-3.6c1-1 1.8-1 2.8 0l1.6 1.6 4.2-4.5c1.2-1.3 2-1.3 3.2-.1l3.2 3.3V17a3.6 3.6 0 0 1-3.6 3.6H6.1C4.5 20.6 3.5 19.7 3 18Z" fill={paint.light} />
    </>;
    case "json": return <>
      <path d="M8.7 3.6C3 3.6 8.8 12 2.6 12c6.2 0 .4 8.4 6.1 8.4M15.3 3.6c5.7 0-.1 8.4 6.1 8.4-6.2 0-.4 8.4-6.1 8.4" />
      <circle cx="12" cy="9.4" r="1.35" fill={paint.main} stroke="none" />
      <circle cx="12" cy="14.6" r="1.35" fill={paint.main} stroke="none" />
    </>;
    default: return null;
  }
}
