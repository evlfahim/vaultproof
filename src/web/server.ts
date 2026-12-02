import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanVault, buildQueue, applyQueue, undoLastApply, loadSettings, CORE_VERSION } from '../core/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const _client = path.resolve(__dirname, 'client');
const WEB_ROOT = fs.existsSync(_client) ? _client : __dirname;
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  const data = JSON.stringify(body, null, 2);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(data);
}

function serveStatic(res: http.ServerResponse, filePath: string): void {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404); res.end('not found'); return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] ?? 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

export function createServer(vaultRoot: string): http.Server {
  const root = path.resolve(vaultRoot);
  return http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const p = url.pathname;
    const settings = loadSettings(root);
    try {
      if (p === '/api/scan') {
        const scan = scanVault(root, { excludeFolders: settings.excludeFolders });
        return sendJson(res, 200, { root: scan.root, noteCount: scan.noteCount, scannedAt: scan.scannedAt, notes: scan.notes.map(n => ({ path: n.path, links: n.links.length, reviewed: n.reviewed, mtime: n.mtime })) });
      }
      if (p === '/api/queue') {
        const scan = scanVault(root, { excludeFolders: settings.excludeFolders });
        const staleDays = url.searchParams.get('staleDays') ? Number(url.searchParams.get('staleDays')) : undefined;
        const limit = url.searchParams.get('limit') ? Number(url.searchParams.get('limit')) : undefined;
        const queue = buildQueue(scan, { staleDays: staleDays ?? settings.staleDays, limit, skipOrphans: settings.actions.skipOrphans });
        return sendJson(res, 200, { queue, noteCount: scan.noteCount, scannedAt: scan.scannedAt });
      }
      if (p === '/api/dry-run') {
        const scan = scanVault(root, { excludeFolders: settings.excludeFolders });
        const queue = buildQueue(scan, { staleDays: settings.staleDays, skipOrphans: settings.actions.skipOrphans });
        return sendJson(res, 200, applyQueue(scan, queue, { dryRun: true, stampReviewed: settings.actions.stampReviewed }));
      }
      if (p === '/api/apply' && req.method === 'POST') {
        const scan = scanVault(root, { excludeFolders: settings.excludeFolders });
        const queue = buildQueue(scan, { staleDays: settings.staleDays, skipOrphans: settings.actions.skipOrphans });
        return sendJson(res, 200, applyQueue(scan, queue, { stampReviewed: settings.actions.stampReviewed }));
      }
      if (p === '/api/undo' && req.method === 'POST') {
        return sendJson(res, 200, undoLastApply(root));
      }
      if (p === '/api/settings') {
        return sendJson(res, 200, settings);
      }
      if (p === '/api/version') {
        return sendJson(res, 200, { version: CORE_VERSION, root });
      }
      // static
      const rel = p === '/' ? '/index.html' : p;
      const filePath = path.join(WEB_ROOT, rel);
      if (!filePath.startsWith(WEB_ROOT)) { res.writeHead(403); res.end(); return; }
      return serveStatic(res, filePath);
    } catch (err) {
      sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
    }
  });
}

export function startServer(
  vault: string,
  port: number,
  opts: { exit?: (code: number) => void; log?: (msg: string) => void } = {},
): http.Server {
  const exit = opts.exit ?? ((code: number) => process.exit(code));
  const log = opts.log ?? ((msg: string) => console.error(msg));
  const server = createServer(vault);
  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      log(`error: port ${port} is already in use — is another VaultProof server running?`);
      log(`Try a different port: PORT=<port> npm run serve:web`);
    } else {
      log(`error: ${err.message}`);
    }
    exit(1);
  });
  server.listen(port, () => {
    console.log(`VaultProof dashboard — vault: ${path.resolve(vault)}`);
    console.log(`Serving at http://localhost:${port}/`);
  });
  return server;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const vault = process.argv[2] ?? process.env.VAULT_ROOT ?? process.cwd();
  const port = Number(process.env.PORT ?? 4173);
  startServer(vault, port);
}
