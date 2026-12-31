import { build } from 'esbuild';
import { copyFile, cp } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

await build({
  absWorkingDir: fileURLToPath(new URL('..', import.meta.url)),
  entryPoints: ['ui/actions.jsx'],
  outdir: 'renderer/assets/astryx',
  bundle: true,
  // The shared icon components live under frontend. Always bind their JSX and
  // neutral preset to the desktop install, even when both workspaces are built.
  alias: {
    'react/jsx-runtime': fileURLToPath(import.meta.resolve('react/jsx-runtime')),
    '@astryxdesign/theme-neutral/built': fileURLToPath(import.meta.resolve('@astryxdesign/theme-neutral/built')),
  },
  format: 'esm',
  jsx: 'automatic',
  minify: true,
  legalComments: 'linked',
  define: { 'process.env.NODE_ENV': '"production"' },
});

const output = new URL('../renderer/assets/astryx/', import.meta.url);
const neutral = new URL('../node_modules/@astryxdesign/theme-neutral/', import.meta.url);
await copyFile(new URL('fonts.css', neutral), new URL('fonts.css', output));
await cp(new URL('fonts/', neutral), new URL('fonts/', output), { recursive: true });

for (const name of ['astryx', 'stylex']) {
  await copyFile(new URL(`../../frontend/public/licenses/${name}.txt`, import.meta.url), new URL(`LICENSE-${name}.txt`, output));
}
for (const name of ['react', 'react-dom', 'scheduler', 'lucide-react']) {
  await copyFile(new URL(`../node_modules/${name}/LICENSE`, import.meta.url), new URL(`LICENSE-${name}.txt`, output));
}
for (const name of ['intl-messageformat', '@formatjs/fast-memoize', '@formatjs/icu-messageformat-parser', '@formatjs/icu-skeleton-parser']) {
  const filename = name.replace('@', '').replace('/', '-');
  await copyFile(new URL(`../node_modules/${name}/LICENSE.md`, import.meta.url), new URL(`LICENSE-${filename}.txt`, output));
}

await copyFile(new URL("../node_modules/@phosphor-icons/react/LICENSE", import.meta.url), new URL("LICENSE-phosphor.txt", output));
