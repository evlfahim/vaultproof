import { describe, it, expect, vi } from 'vitest';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

vi.mock('obsidian', async () => await import('./obsidian-stub.js'));

import VaultProofPlugin from '../plugin/main.js';

function makePlugin(root: string) {
  const app = { vault: { adapter: { getBasePath: () => root }, getRoot: () => root }, workspace: { getLeavesOfType: () => [], getRightLeaf: () => null, getLeaf: () => ({ setViewState: async () => {} }), revealLeaf: () => {} } };
  const plugin = new VaultProofPlugin(app, {});
  return plugin;
}

describe('Obsidian plugin skeleton', () => {
  it('exposes queue from the core engine', () => {
    const root = path.resolve('test/fixtures/vault');
    const plugin = makePlugin(root);
    const queue = plugin.queue();
    expect(Array.isArray(queue)).toBe(true);
    expect(queue.length).toBeGreaterThan(0);
    expect(queue[0]).toHaveProperty('proof');
  });

  it('scan respects settings excludeFolders', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-plugin-'));
    try {
      fs.mkdirSync(path.join(tmp, 'A'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'A', 'a.md'), '---\nreviewed: 2026-12-01\n---\n[[B]]\n');
      fs.writeFileSync(path.join(tmp, 'b.md'), 'no links\n');
      fs.writeFileSync(path.join(tmp, '.vaultproof.json'), JSON.stringify({ excludeFolders: ['A'] }));
      const plugin = makePlugin(tmp);
      const scan = plugin.scan();
      expect(scan.notes.map(n => n.path)).toEqual(['b.md']);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });

  it('apply dry-run does not write files', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-plugin-'));
    try {
      fs.writeFileSync(path.join(tmp, 'a.md'), '---\ncreated: 2026-01-01\n---\nbody\n');
      const plugin = makePlugin(tmp);
      const before = fs.readFileSync(path.join(tmp, 'a.md'), 'utf8');
      await plugin.apply(true);
      expect(fs.readFileSync(path.join(tmp, 'a.md'), 'utf8')).toBe(before);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
});
