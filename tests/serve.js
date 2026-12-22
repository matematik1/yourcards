// Маленький статичний сервер для локальної розробки: npm start → http://localhost:8080
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = normalize(fileURLToPath(new URL('..', import.meta.url)));
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
};

createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = normalize(join(root, path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(root) || file.split(sep).some((part) => part.startsWith('.'))) throw new Error('forbidden');
    // Як на GitHub Pages: адреса без розширення відкриває файл .html
    const body = await readFile(file).catch((err) => (extname(file) ? Promise.reject(err) : readFile(`${file}.html`)));
    const html = (extname(file) || '.html') === '.html';
    res.writeHead(200, { 'Content-Type': types[extname(file) || '.html'] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    // На сайті правила безпеки дозволяють лише справжній сервер, а локально потрібен ще й тестовий
    res.end(html ? body.toString().replaceAll('https://yourcards-api.yourcards-api.workers.dev', '$& http://localhost:8787') : body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(8080, '127.0.0.1', () => console.log('http://localhost:8080'));
