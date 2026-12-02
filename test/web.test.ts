import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import type { AddressInfo } from 'node:net';
import { createServer } from '../src/web/server.js';

const fixture = path.resolve(__dirname, 'fixtures/vault');
let server: ReturnType<typeof createServer>;
let base: string;
let tmp: string;

beforeAll(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-web-'));
  fs.cpSync(fixture, tmp, { recursive: true });
  server = createServer(tmp);
  await new Promise<void>(r => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  await new Promise(r => server.close(r));
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe('web server', () => {
  it('serves queue JSON', async () => {
    const res = await fetch(`${base}/api/queue`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.queue)).toBe(true);
    expect(body.queue.length).toBeGreaterThan(0);
    expect(body.queue[0].proof).toBeDefined();
  });
  it('serves index.html', async () => {
    const res = await fetch(`${base}/`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('VaultProof');
  });
  it('dry-run does not write', async () => {
    const res = await fetch(`${base}/api/dry-run`);
    expect(res.status).toBe(200);
    expect(fs.existsSync(path.join(tmp, '.vaultproof-backup'))).toBe(false);
  });
  it('apply then undo round-trips', async () => {
    const res = await fetch(`${base}/api/apply`, { method: 'POST' });
    const body = await res.json();
    expect(body.applied.length).toBeGreaterThan(0);
    const undo = await fetch(`${base}/api/undo`, { method: 'POST' });
    const ub = await undo.json();
    expect(ub.restored.length).toBeGreaterThan(0);
  });
});

describe('settings reload', () => {
  it('picks up .vaultproof.json edits per request', async () => {
    const file = path.join(tmp, '.vaultproof.json');
    fs.writeFileSync(file, JSON.stringify({ staleDays: 7, excludeFolders: [], actions: { stampReviewed: true, skipOrphans: false } }));
    const res = await fetch(`${base}/api/settings`);
    const body = await res.json();
    expect(body.staleDays).toBe(7);
    fs.rmSync(file, { force: true });
  });
});

describe('startServer EADDRINUSE', () => {
  it('exits 1 with a clean message when the port is taken', async () => {
    const { startServer } = await import('../src/web/server.js');
    const blocker = createServer(tmp);
    await new Promise<void>(r => blocker.listen(0, r));
    const port = (blocker.address() as AddressInfo).port;
    const messages: string[] = [];
    let exitCode: number | null = null;
    const s = startServer(tmp, port, { exit: c => { exitCode = c; }, log: m => messages.push(m) });
    await new Promise(r => setTimeout(r, 200));
    expect(exitCode).toBe(1);
    expect(messages.join('\n')).toContain('already in use');
    await new Promise(r => blocker.close(r));
    try { s.close(); } catch {}
  });
});
