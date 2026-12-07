#!/usr/bin/env node
/**
 * serve.mjs — 本地预览（因为用了 ES Module，不能直接双击打开 html）
 *   node serve.mjs            → http://localhost:5173
 *   node serve.mjs --port 8080
 */

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const portArg = process.argv.indexOf('--port');
const PORT = portArg > -1 ? Number(process.argv[portArg + 1]) : 5173;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';

    const safePath = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    const filePath = join(ROOT, safePath);

    if (!filePath.startsWith(ROOT)) {
      res.writeHead(403).end('Forbidden');
      return;
    }

    const s = await stat(filePath).catch(() => null);
    if (!s || s.isDirectory()) {
      const notFound = await readFile(join(ROOT, '404.html')).catch(() => null);
      res.writeHead(404, { 'Content-Type': MIME['.html'] });
      res.end(notFound || 'Not Found');
      return;
    }

    const body = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(body);
  } catch (err) {
    res.writeHead(500).end(String(err));
  }
});

server.listen(PORT, () => {
  console.log(`\n  \x1b[36m▸\x1b[0m 本地预览已启动：\x1b[1mhttp://localhost:${PORT}\x1b[0m`);
  console.log(`  \x1b[2m首页 / 文章页 / 写作后台：/admin.html / 404：/404.html\x1b[0m\n`);
});
