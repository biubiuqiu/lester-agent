import type { GlyphArtProps } from "./types";

/** Front-facing versions of the cloud computer and its layers for small UI slots. */
export function CloudArt({ kind, compact, paint, gradient, depth, open }: GlyphArtProps) {
  switch (kind) {
    case "project":
    case "personal-project":
    case "folder":
      return <>
        <path d="M1.7 6a2.6 2.6 0 0 1 2.6-2.6h4.3c1.6 0 2 2 3.6 2h7a2.6 2.6 0 0 1 2.6 2.6v10a2.6 2.6 0 0 1-2.6 2.6H4.3A2.6 2.6 0 0 1 1.7 18Z" fill={depth} />
        <rect x="3.5" y={open ? 6.9 : 7.5} width="16.6" height="9" rx="1.4" fill={paint.paper} />
        <path d={open ? "M4 11.5A2 2 0 0 1 6 10h15a1.8 1.8 0 0 1 1.7 2.4l-1.9 6a3 3 0 0 1-2.9 2.2H4.2a2.2 2.2 0 0 1-2.1-2.8Z" : "M1.7 11.3a2 2 0 0 1 2-2h16.1a2 2 0 0 1 2 2v6.6a2.7 2.7 0 0 1-2.7 2.7H4.4a2.7 2.7 0 0 1-2.7-2.7Z"} fill={gradient} stroke={paint.shade} strokeWidth=".6" strokeOpacity=".52" />
        {!compact && <path d={open ? "M6 10.6h15" : "M4 9.9h15.5"} stroke={paint.paper} strokeOpacity=".72" strokeWidth=".85" />}
        {kind === "personal-project" && <path d="m9.8 14.7 2.7-2.3 2.7 2.3v3.1h-5.4Z" fill={paint.paper} />}
      </>;
    case "terminal":
      return <>
        <rect x="1.5" y="3.7" width="21" height="17.5" rx="4.2" fill={paint.ink} />
        <rect x="1.5" y="2.8" width="21" height="16.8" rx="4" fill={gradient} />
        <rect x="2.2" y="3.5" width="19.6" height="15.4" rx="3.5" fill={depth} />
        <path d="m6.1 7.9 4.1 3.5-4.1 3.5m6.6 0h5.4" stroke={paint.paper} strokeWidth={compact ? 2.2 : 1.9} />
      </>;
    case "computer":
      return <>
        <rect x="5" y="4" width="16" height="17" rx="3" fill={paint.shade} />
        <rect x="3" y="2" width="17.5" height="18.4" rx="3.2" fill={gradient} stroke={paint.shade} strokeWidth=".7" />
        <rect x="5" y="4.1" width="13.5" height="10.7" rx="2.4" fill={paint.ink} />
        <path d="M9 7v1.5M14.5 7v1.5M9.6 11l1 1h2.3l1-1" stroke={paint.accent} strokeWidth={compact ? 1.55 : 1.3} />
        <rect x="7" y="16.6" width="6" height="1.3" rx=".65" fill={paint.shade} />
        <circle cx="16.8" cy="17.3" r="1.18" fill={paint.paper} />
        {!compact && <path d="M4 19.5h11.5l1 2.8H2.2Z" fill={paint.light} stroke={paint.shade} strokeWidth=".65" />}
      </>;
    case "conversation":
      return <>
        <path d="M2 8a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5h-6l-5.7 3v-3.3A5 5 0 0 1 2 14Z" fill={depth} />
        <rect x="3" y="3.4" width="18" height="14.4" rx="4.4" fill={gradient} />
        <path d="M7 9h10M7 13h6" stroke={paint.paper} strokeWidth={compact ? 1.9 : 1.6} />
      </>;
    case "image":
    case "json":
      return <>
        <rect x="2" y="3" width="20" height="18" rx="3.5" fill={depth} />
        <rect x="3" y="3.5" width="18" height="16" rx="3" fill={gradient} />
        {kind === "image" ? <>
          <circle cx="8" cy="8.5" r="2" fill={paint.paper} />
          <path d="m4.8 17 4.3-4.9 2.4 2.1 4.1-5.2 4 8Z" fill={paint.paper} />
        </> : <path d="M9 7Q7 7 7 9v1l-1.5 2L7 14v1q0 2 2 2m6-10q2 0 2 2v1l1.5 2-1.5 2v1q0 2-2 2" stroke={paint.paper} strokeWidth="1.8" />}
      </>;
    default: return null;
  }
}
