import type { GlyphPaint, ProductGlyphKind } from "./types";

type Family = "sky" | "keycap" | "amber" | "blue" | "violet" | "teal" | "indigo" | "coral" | "slate";
export const glyphFamilies: Record<ProductGlyphKind, Family> = {
  "file-upload": "blue", spreadsheet: "teal", markdown: "slate", pdf: "coral", slides: "amber",
  archive: "amber", audio: "coral", video: "violet", database: "teal",
  config: "slate", word: "blue", vector: "violet", typeface: "indigo",
  microphone: "teal", devices: "slate", server: "indigo", help: "amber",
  folder: "sky", terminal: "keycap", image: "teal", json: "amber",
  "personal-project": "sky", project: "sky", artifact: "violet", document: "blue",
  conversation: "blue", web: "teal", context: "indigo", analysis: "teal", code: "keycap",
  review: "violet", skill: "violet", designer: "coral", strategy: "blue", bolt: "amber",
  model: "indigo", agent: "indigo", compass: "teal", computer: "slate", profile: "coral",
  automation: "blue", connections: "blue", publish: "teal", memory: "coral", onboarding: "teal",
};

/** Object identity has its own palette; application status and theme remain separate. */
export function glyphPaint(kind: ProductGlyphKind, inherited?: string, navigation = false): GlyphPaint {
  const family = glyphFamilies[kind];
  const color = (role: keyof GlyphPaint) => `var(--lester-glyph-${family}-${role})`;
  const paper = "var(--lester-color-surface)";
  if (inherited) return { ink: inherited, main: inherited, light: paper, paper };
  // In a menu, keep a trace of the object colour, with the same ink across rows.
  if (navigation) return {
    ink: "currentColor",
    main: `color-mix(in srgb, ${color("main")} 40%, currentColor)`,
    light: `color-mix(in srgb, ${color("main")} 24%, ${paper})`,
    paper: "var(--lester-paper)",
  };
  return { ink: color("ink"), main: color("main"), light: color("light"), paper: color("paper") };
}
