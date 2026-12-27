// Lokal ishga tushirish: node serve.mjs, so'ng http://localhost:8080
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('.', import.meta.url)), port = process.env.PORT || 8080;
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' };
createServer(async (q, a) => {
  try {
    const p = normalize(join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')));
    if (!p.startsWith(root) || p.includes(sep + '.')) throw 0;
    const body = await readFile(p);
    a.writeHead(200, { 'Content-Type': mime[extname(p)] || 'application/octet-stream' }); a.end(body);
  } catch { a.writeHead(404); a.end('Topilmadi'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
