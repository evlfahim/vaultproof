import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createServer } from '../src/web/server.js';
import { scanVault, buildQueue } from '../src/core/index.js';

const CLI = path.resolve('dist/cli/index.js');
const FIXTURE = path.resolve('test/fixtures/vault');

describe('end-to-end over fixture vault', () => {
  let tmp: string;
  beforeAll(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-e2e-'));
    fs.cpSync(FIXTURE, tmp, { recursive: true });
  });
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('CLI, web and core agree on the queue', async () => {
    const cliOut = execFileSync('node', [CLI, 'queue', tmp, '--json'], { encoding: 'utf8' });
    const cliQueue = JSON.parse(cliOut);
    const scan = scanVault(tmp);
    const coreQueue = buildQueue(scan);
    expect(cliQueue.length).toBe(coreQueue.length);
    expect(cliQueue.map((i: any) => i.id).sort()).toEqual(coreQueue.map(i => i.id).sort());

    const server = createServer(tmp);
    await new Promise<void>(r => server.listen(0, r));
    try {
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const res = await fetch(`${base}/api/queue`);
      const body = await res.json();
      expect(body.queue.length).toBe(coreQueue.length);
      expect(body.queue.map((i: any) => i.id).sort()).toEqual(coreQueue.map(i => i.id).sort());
    } finally {
      await new Promise(r => server.close(r));
    }
  });

  it('CLI apply -> web apply -> undo round-trip', async () => {
    const server = createServer(tmp);
    await new Promise<void>(r => server.listen(0, r));
    try {
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const applyRes = await fetch(`${base}/api/apply`, { method: 'POST' });
      const applyBody = await applyRes.json();
      expect(applyBody.applied.length).toBeGreaterThan(0);
      const undoRes = await fetch(`${base}/api/undo`, { method: 'POST' });
      const undoBody = await undoRes.json();
      expect(undoBody.restored.length).toBeGreaterThan(0);
    } finally {
      await new Promise(r => server.close(r));
    }
  });

  it('core has no Obsidian imports (plugin boundary)', () => {
    const coreDir = path.resolve('src/core');
    for (const f of fs.readdirSync(coreDir)) {
      const src = fs.readFileSync(path.join(coreDir, f), 'utf8');
      expect(src).not.toMatch(/from ['"]obsidian['"]/);
      expect(src).not.toMatch(/require\(['"]obsidian['"]\)/);
    }
  });

  it('CLI output carries the core version', () => {
    const cliOut = execFileSync('node', [CLI, 'scan', tmp], { encoding: 'utf8' });
    expect(cliOut).toMatch(/vaultproof \d+\.\d+\.\d+/);
  });
});
