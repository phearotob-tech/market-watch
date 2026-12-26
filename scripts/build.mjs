// Fallback build with Bun (no Vite needed): `bun scripts/build.mjs`, then `npm start`.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const out = await Bun.build({ entrypoints: ['src/main.tsx'], outdir: 'dist', minify: true, define: { 'process.env.NODE_ENV': '"production"' } });
if (!out.success) { console.error(out.logs); process.exit(1); }
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', readFileSync('index.html', 'utf8')
  .replace('<script type="module" src="/src/main.tsx"></script>', '<script type="module" src="/main.js"></script>')
  .replace('</head>', '  <link rel="stylesheet" href="/main.css" />\n</head>'));
cpSync('public', 'dist', { recursive: true });
console.log('built dist/');
