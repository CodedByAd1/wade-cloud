// Vercel runs this for every release. It puts all files that visitors may load in dist/, at the same addresses as in server.js.
import { cpSync, rmSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
for (const [from, to] of [
  ['public', ''],
  ['node_modules/@fontsource-variable', 'vendor/fonts'],
  ...['LICENSE', 'build', 'examples/jsm'].map((part) => [`node_modules/three/${part}`, `vendor/three/${part}`]),
]) cpSync(from, `dist/${to}`, { recursive: true });
