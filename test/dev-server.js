// Servidor local de teste: roda o Worker de verdade com o banco simulado.
// Uso: node test/dev-server.js  → http://localhost:8787
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import worker from '../src/worker.js';
import { createDb } from './d1-shim.js';

const PUBLIC = new URL('../public/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff': 'font/woff' };
const ASSETS = {
  async fetch(req) {
    let p = new URL(req.url).pathname;
    if (p === '/') p = '/index.html';
    const file = normalize(join(PUBLIC, p));
    if (!file.startsWith(PUBLIC)) return new Response('no', { status: 403 });
    try {
      return new Response(await readFile(file), { headers: { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
        // mesma CSP de produção (public/_headers), para pegar violações nos testes
        'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" } });
    } catch { return new Response('Not found', { status: 404 }); }
  },
};
const env = { DB: createDb(), ASSETS };
const port = Number(process.env.PORT || 8787);

createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const request = new Request(`http://localhost:${port}${req.url}`, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body });
  // atalho só do servidor de teste local: deixa a conta avançada para conferir as telas
  if (req.url === '/__dev/boost') {
    env.DB.raw.exec(`UPDATE players SET stage_max = 14, farm_stage = 14, gold = 500000, minerio = 300, protecao = 5;
      UPDATE heroes SET level = 18;
      INSERT INTO stickers (user_id, sticker_key, count) VALUES (1, 'cascavel', 2), (1, 'calango', 1), (1, 'cabra_cabriola', 1);`);
    res.writeHead(200); res.end('ok'); return;
  }
  if (req.url === '/__dev/asc') {
    env.DB.raw.exec(`UPDATE players SET stage_max = 70, farm_stage = 70, gold = 90000000, fitas = 5000, minerio = 500;
      UPDATE heroes SET level = 45, stars = 6, awaken = 3;`);
    res.writeHead(200); res.end('ok'); return;
  }
  if (req.url === '/__dev/late') {
    env.DB.raw.exec(`UPDATE players SET stage_max = 52, farm_stage = 52, gold = 900000, minerio = 500;
      UPDATE heroes SET level = 30;
      INSERT OR IGNORE INTO heroes (user_id, hero_key, level, created_at) VALUES (1, 'mc', 30, 1), (1, 'nina', 30, 2), (1, 'catireiro', 30, 3), (1, 'raimundo', 30, 4);
      INSERT OR IGNORE INTO stickers (user_id, sticker_key, count, in_album) VALUES (1, 'ema', 1, 1), (1, 'cupinzeiro', 0, 1), (1, 'seriema', 1, 0), (1, 'pe_de_garrafa', 0, 1), (1, 'piranha', 2, 0);`);
    res.writeHead(200); res.end('ok'); return;
  }
  if (req.url === '/__dev/admin') { env.DB.raw.exec('UPDATE users SET is_admin = 1 WHERE id = 1'); res.writeHead(200); res.end('ok'); return; }
  const r = await worker.fetch(request, env);
  const headers = Object.fromEntries(r.headers);
  if (r.headers.getSetCookie) headers['set-cookie'] = r.headers.getSetCookie();
  res.writeHead(r.status, headers);
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, () => console.log(`http://localhost:${port}`));

export { env };
