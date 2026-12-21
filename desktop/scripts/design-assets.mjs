import { readFile } from 'node:fs/promises';

const readFrontend = path => readFile(new URL(`../../frontend/${path}`, import.meta.url), 'utf8');

// The Web type is the authoritative list. Validate names, since a duplicate
// replacing a missing glyph would still pass a count-only check.
export function productGlyphs(types, gallery, paints) {
  const declaration = /export\s+type\s+ProductGlyphKind\s*=([^;]+);/.exec(types)?.[1];
  const kinds = declaration?.split('|').map(part => part.trim()).filter(Boolean) ?? [];
  const missing = new Set();
  for (const kind of kinds) {
    const name = /^(["'])([\w-]+)\1$/.exec(kind)?.[2];
    if (!name || name === 'lester' || missing.has(name)) throw new Error(`Invalid ProductGlyphKind: ${kind}`);
    missing.add(name);
  }
  if (!missing.size) throw new Error('Missing ProductGlyphKind declaration');

  const glyphs = new Map();
  for (const [svg, name] of gallery.matchAll(/<svg\b(?=[^>]*\bdata-size="24")[^>]*\bdata-product-glyph="([\w-]+)"[^>]*>[\s\S]*?<\/svg>/g)) {
    if (!missing.delete(name)) throw new Error(`Unexpected or duplicate 24px product glyph: ${name}`);
    // Standalone SVGs cannot inherit application variables.
    const resolved = svg.replace(/var\(--lester-([\w-]+)(?:,\s*([^)]*))?\)/g, (_, key, fallback) => {
      if (!Object.hasOwn(paints, key) && fallback === undefined) throw new Error(`Unknown design paint: ${key}`);
      return paints[key] ?? fallback;
    });
    glyphs.set(`${name}.svg`, resolved.replace(/^<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"'));
  }
  if (missing.size) throw new Error(`Missing 24px product glyphs: ${[...missing].join(', ')}. Rebuild the frontend design gallery.`);
  return glyphs;
}

export async function sharedDesignAssets() {
  const tokens = JSON.parse(await readFrontend('src/design/tokens.json'));
  const values = { ...Object.fromEntries(Object.entries(tokens.tokens).map(([key, token]) => [key, token.value])), ...tokens.themes.graphite.values };
  const glyphs = productGlyphs(await readFrontend('src/components/glyph-art/types.ts'), await readFrontend('public/design-system.html'), values);
  const css = `/* Generated from frontend/src/design/tokens.json. */\n:root {\n${Object.entries(values).map(([key, value]) => `  --lester-${key}: ${value};`).join('\n')}\n}\n`;
  return { glyphs, css, mark: await readFrontend('src/app/icon.svg') };
}
