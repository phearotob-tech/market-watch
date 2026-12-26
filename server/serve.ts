import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleRaw } from './proxy';

const root = fileURLToPath(new URL('../dist', import.meta.url));
const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0];
  if (path === '/api/raw') return handleRaw(req, res);
  let file = normalize(join(root, path === '/' ? 'index.html' : path));
  if (!file.startsWith(root + sep)) { res.statusCode = 403; return res.end(); }
  try { const body = await readFile(file); res.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream'); res.end(body); }
  catch { res.statusCode = 404; res.end('not found'); }
}).listen(Number(process.env.PORT ?? 8787), () => console.log(`http://localhost:${process.env.PORT ?? 8787}`));
