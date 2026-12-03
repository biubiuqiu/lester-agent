/** Shared by the application, favicon and offline design workbench. */
export function BrandMarkArt({ prefix, className = "", size = 64, colors }: { prefix: string; className?: string; size?: number; colors?: Record<string, string> }) {
  const paint = (key: string) => colors?.[key] ?? `var(--lester-${key})`;
  return <svg xmlns="http://www.w3.org/2000/svg" className={className || undefined} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${prefix}-tile`} x1="7" y1="3" x2="54" y2="62" gradientUnits="userSpaceOnUse">
        <stop stopColor={paint("logo-tile")} /><stop offset="1" stopColor={paint("logo-tile-end")} />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${prefix}-tile)`} />
    <path d="M20 14 38 12c-3 1.6-4 3.5-5 7.2L26 46c9.5.2 19-3.2 24.5-9l-4 11.2c-9.4-1.4-19.3.1-32.2 2.4 3.8-2 4.8-4.3 5.8-8.3l5.4-21.6c1-4-.3-5.8-5.5-6.7Z" fill={paint("logo-stem-light")} />
    <path d="M40.4 43.9c4.2-1.7 7.4-4 10.1-6.9l-2.1 5.9c-2.7-.2-5.3.1-8 1Z" fill={paint("logo-fold-end")} />
  </svg>;
}
