// serve.mjs: serve site/ on this machine only, with the same headers vercel.json gives it live.   node tools/serve.mjs [port=4500]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const top = fileURLToPath(new URL('..', import.meta.url)),
  root = path.join(top, 'site'),
  port = +(process.argv[2] || 4500);
const headers = JSON.parse(fs.readFileSync(path.join(top, 'vercel.json'))).headers[0].headers,
  TYPE = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.jpg': 'image/jpeg',
  };
http
  .createServer((req, res) => {
    for (const { key, value } of headers) res.setHeader(key, value);
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405);
      return res.end();
    }
    let file;
    try {
      file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    } catch {
      res.writeHead(400);
      return res.end();
    }
    if (file.endsWith(path.sep)) file += 'index.html';
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404);
      return res.end('Not found');
    }
    res.writeHead(200, { 'content-type': TYPE[path.extname(file)] || 'application/octet-stream' });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/`));
