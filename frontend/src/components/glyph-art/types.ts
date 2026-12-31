export type ProductGlyphKind = "folder" | "terminal" | "image" | "json" | "personal-project" | "artifact" | "document" | "analysis" | "web" | "code" | "review" | "project" | "conversation" | "skill" | "agent" | "designer" | "compass" | "strategy" | "bolt" | "model" | "computer" | "context" | "profile" | "automation" | "connections" | "publish" | "memory" | "onboarding"
  | "spreadsheet" | "markdown" | "pdf" | "slides" | "archive" | "audio" | "video" | "database"
  | "config" | "word" | "vector" | "typeface" | "file-upload" | "microphone" | "devices" | "server" | "help";

export type GlyphPaint = { ink: string; main: string; light: string; paper: string };
export type GlyphArtProps = { kind: ProductGlyphKind; compact: boolean; open?: boolean; paint: GlyphPaint; gradient: string };
