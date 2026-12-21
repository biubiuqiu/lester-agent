import './build-controls.mjs';
import { sharedDesignAssets } from './design-assets.mjs';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const desktop = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(desktop, 'renderer/assets');
await mkdir(target, { recursive: true });
const { glyphs, css, mark } = await sharedDesignAssets();
await writeFile(resolve(target, 'tokens.css'), css);
await writeFile(resolve(target, 'lester.svg'), mark);
for (const [filename, svg] of glyphs) await writeFile(resolve(target, filename), svg);
for (const [source, name] of [
  ['@xterm/xterm/lib/xterm.js', 'xterm.js'], ['@xterm/xterm/css/xterm.css', 'xterm.css'],
  ['@xterm/addon-fit/lib/addon-fit.js', 'addon-fit.js'],
]) await copyFile(resolve(desktop, 'node_modules', source), resolve(target, name));
const notices = [];
for (const packageName of ['@xterm/xterm', '@xterm/addon-fit']) {
  const directory = resolve(desktop, 'node_modules', packageName);
  const metadata = JSON.parse(await readFile(resolve(directory, 'package.json'), 'utf8'));
  notices.push(`${packageName} ${metadata.version}\n\n${await readFile(resolve(directory, 'LICENSE'), 'utf8')}`);
}
await writeFile(resolve(target, 'THIRD_PARTY_NOTICES.txt'), notices.join('\n\n---\n\n'));
process.stdout.write(`Synced Graphite tokens, canonical Lester mark, ${glyphs.size} production glyphs and terminal assets.\n`);
