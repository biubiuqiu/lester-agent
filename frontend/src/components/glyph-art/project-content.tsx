import type { GlyphArtProps } from "./types";

export function ProjectContentArt({ kind, compact, paint, gradient }: GlyphArtProps) {
  switch (kind) {
    case "artifact": return <>
      <path d="M10.9 2.6a2.4 2.4 0 0 1 2.2 0l7.3 3.9c.8.4 1.1 1 1.1 1.8v7.6c0 .9-.3 1.5-1.1 1.9l-7.3 3.8a2.4 2.4 0 0 1-2.2 0l-7.3-3.8c-.8-.4-1.1-1-1.1-1.9V8.3c0-.8.3-1.4 1.1-1.8Z" fill={gradient} />
      <path d="m2.9 7.3 9.1 4.8 9.1-4.8M12 12.1v9.6" />
      {!compact && <path d="m7.3 4.9 9.3 4.9V13" />}
    </>;
    case "file-upload":
    case "document": return <>
      <path d="M4 5.2a2.7 2.7 0 0 1 2.7-2.7h6.1c.8 0 1.3.2 1.8.7l4.7 4.7c.5.5.7 1 .7 1.8v9.1a2.7 2.7 0 0 1-2.7 2.7H6.7A2.7 2.7 0 0 1 4 18.8Z" fill={gradient} />
      <path d="M13.5 2.7v4.1a2.2 2.2 0 0 0 2.2 2.1h4" fill={paint.light} />
      {kind === "file-upload"
        ? <path data-glyph-part="upload" d="M11.3 17.9v-6.5m-3.1 3 3.1-3.1 3.1 3.1" />
        : <path data-glyph-part="line" d={compact ? "M8.2 14.3h6.4" : "M8 12.8h8m-8 3.9h5.2"} />}
    </>;
    case "web": return <>
      <circle cx="12" cy="12" r="9.6" fill={gradient} />
      <ellipse cx="12" cy="12" rx="4.2" ry="9.5" />
      <path d="M2.5 12h19" />
    </>;
    case "context": return <>
      <path data-glyph-part="sheet" d="M6.8 14.6V5.5a3 3 0 0 1 3-3h8.7a3 3 0 0 1 3 3v9.1a3 3 0 0 1-3 3" fill={paint.light} />
      <rect x="2.5" y="6.5" width="14.7" height="15" rx="3" fill={gradient} />
      <path d={compact ? "M7 14h5.8" : "M6.7 12h6.2m-6.2 4h4"} />
    </>;
    default: return null;
  }
}
