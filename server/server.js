import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dispatchApiRequest } from './routes/apiRouter.js';
import { MIME_TYPES, sendJson } from './utils/http.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIR = path.resolve(__dirname, '../client');
const PORT = Number(process.env.PORT) || 3000;

/**
 * Safely resolve a URL pathname inside CLIENT_DIR, preventing directory traversal.
 * @param {string} pathname
 * @returns {string|null}
 */
function resolveClientPath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  if (decoded.includes('\0') || decoded.includes('..')) {
    return null;
  }

  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const resolved = path.resolve(CLIENT_DIR, relative);

  if (resolved !== CLIENT_DIR && !resolved.startsWith(CLIENT_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

async function serveStaticFile(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let filePath = resolveClientPath(pathname);
  if (!filePath) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  try {
    let info = await stat(filePath);
    if (info.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
      info = await stat(filePath);
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isImmutableAsset = ['.jpg', '.jpeg', '.png', '.webp', '.svg', '.ico'].includes(ext);
    const cacheControl = isImmutableAsset ? 'public, max-age=86400' : 'no-cache';

    const content = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': content.length,
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff'
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(content);
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    console.error('[Static Error]', pathname, err);
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal Server Error');
  }
}

const server = createServer(async (req, res) => {
  const host = req.headers.host || `localhost:${PORT}`;
  let urlObj;
  try {
    urlObj = new URL(req.url || '/', `http://${host}`);
  } catch {
    return sendJson(res, 400, { ok: false, error: 'Malformed request URL' });
  }

  if (urlObj.pathname.startsWith('/api/')) {
    return dispatchApiRequest(req, res, urlObj);
  }

  return serveStaticFile(req, res, urlObj.pathname);
});

server.listen(PORT, () => {
  console.log(`Career Connect J&K running at http://localhost:${PORT}`);
});
