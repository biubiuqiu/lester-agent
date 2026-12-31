import type { GlyphArtProps } from "./types";

/** The compact set keeps the microphone cradle, phone bezel and drive bays open at sidebar size. */
export function SiteArt({ kind, compact, paint, gradient }: GlyphArtProps) {
  switch (kind) {
    case "microphone": return <>
      <path d="M4.2 10a7.8 7.8 0 0 0 15.6 0M12 17.8v3.6m-3.5 0h7" />
      <g data-glyph-part="capsule">
        <rect x="8" y="2.1" width="8" height="12.1" rx="4" fill={gradient} />
        {!compact && <path d="M8 7h2.1M8 10h2.1" strokeWidth="1.45" />}
      </g>
    </>;
    case "devices": return <>
      <rect x="2" y="3.4" width="17.5" height="13.4" rx="3" fill={gradient} />
      <path d="M8.5 16.8v3.4m-3.1 0h6.1" />
      <g data-glyph-part="handset">
        <rect x="13.9" y="8.3" width="8.2" height="12.8" rx="2.3" fill={paint.paper} />
        <path d={compact ? "M17.1 18.2h1.8" : "M16.8 18.3h2.4"} strokeWidth="1.55" />
      </g>
    </>;
    case "server": return <>
      {[3.2, 13.6].map((y, index) => <g key={y} data-glyph-part={index ? "tray" : undefined} transform={`translate(0 ${y})`}>
        <rect x="2.5" width="19" height="7.2" rx="2.5" fill={index ? gradient : paint.light} />
        <circle cx="6.6" cy="3.6" r={compact ? 1.25 : 1.1} stroke="none" fill={paint.ink} />
        <path d="M12.6 3.6h4.8" />
      </g>)}
    </>;
    case "help": return <>
      <circle cx="12" cy="12" r="9.7" fill={gradient} />
      <g data-glyph-part="question">
        <path d="M9.1 9.2c.4-3.4 6.1-3.3 5.9.2-.1 2.1-3 2.3-3 4.2" strokeWidth={compact ? 2.1 : 1.9} />
        <circle cx="12" cy="17" r={compact ? 1.3 : 1.15} fill={paint.ink} stroke="none" />
      </g>
    </>;
    default: return null;
  }
}
