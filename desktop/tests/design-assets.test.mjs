import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { productGlyphs, sharedDesignAssets } from '../scripts/design-assets.mjs';

const types = 'export type ProductGlyphKind = "folder" | "terminal";';
const icon = (name, size = 24) => `<svg data-product-glyph="${name}" data-size="${size}"><path fill="var(--lester-grey)" /></svg>`;
const paint = { grey: '#777' };

test('the desktop uses only the 24px gallery art, with resolved paint', () => {
  const gallery = icon('folder', 16) + icon('terminal') + icon('folder') + '<svg data-size="24"></svg>';
  const glyphs = productGlyphs(types, gallery, paint);
  assert.deepEqual([...glyphs.keys()], ['terminal.svg', 'folder.svg']);
  assert.match(glyphs.get('folder.svg'), /fill="#777"/);
  assert.throws(() => productGlyphs(types, gallery, {}), /Unknown design paint/);
});

test('reject stale, duplicate, unexpected and untyped gallery entries', () => {
  assert.throws(() => productGlyphs(types, icon('folder') + icon('terminal', 32), paint), /Missing.*terminal/);
  assert.throws(() => productGlyphs(types, icon('folder').repeat(2), paint), /duplicate.*folder/);
  assert.throws(() => productGlyphs(types, icon('other'), paint), /Unexpected.*other/);
  assert.throws(() => productGlyphs('', '', {}), /Missing ProductGlyphKind/);
});

test('desktop assets match the shared Web gallery, canonical mark and default theme', async () => {
  const folder = new URL('../renderer/assets/', import.meta.url);
  const { glyphs, css, mark } = await sharedDesignAssets();
  const paths = (await readdir(folder)).filter(name => name.endsWith('.svg'));
  assert.deepEqual(paths.sort(), [...glyphs.keys(), 'lester.svg'].sort());
  for (const [name, content] of [...glyphs, ['lester.svg', mark], ['tokens.css', css]]) {
    assert.equal(await readFile(new URL(name, folder), 'utf8'), content, name);
  }
});
