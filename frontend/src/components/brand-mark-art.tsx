/** Shared by the application, favicon and offline design workbench. */
export function BrandMarkArt({ prefix, className = "", size = 64, colors, writing = false }: { prefix: string; className?: string; size?: number; writing?: boolean; colors?: Record<string, string> }) {
  const stem = "M25.5 13.5Q26 12 28 12H40L31 39H52L48.6 49Q48 51 46 51H13Z";
  const paint = (key: string) => colors?.[key] ?? `var(--lester-${key})`;
  return <svg xmlns="http://www.w3.org/2000/svg" className={className || undefined} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${prefix}-tile`} x1="7" y1="3" x2="54" y2="62" gradientUnits="userSpaceOnUse">
        <stop stopColor={paint("logo-tile")} /><stop offset="1" stopColor={paint("logo-tile-end")} />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${prefix}-tile)`} />
    {writing && <path d={stem} fill={paint("logo-stem-light")} opacity={0.24} />}
    <path className={writing ? "writing-stem" : undefined} d={stem} fill={paint("logo-stem-light")} />
    <path className={writing ? "writing-fold" : undefined} d="M40 51 52 39l-3.4 10Q48 51 46 51Z" fill={paint("logo-fold-end")} />
  </svg>;
}
