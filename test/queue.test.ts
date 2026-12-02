import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { scanVault, buildQueue } from '../src/core/index.js';

const fixture = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/vault');
const scan = scanVault(fixture);
const now = new Date('2026-12-03T00:00:00Z');

describe('buildQueue', () => {
  it('emits items with proof (file, line, context, reason, action)', () => {
    const queue = buildQueue(scan, { now, staleDays: 90 });
    expect(queue.length).toBeGreaterThan(0);
    for (const item of queue) {
      expect(item.id).toMatch(/^q-/);
      expect(item.proof.file).toBe(item.path);
      expect(item.proof.reason).toBe(item.reason);
      expect(item.proof.suggestedAction).toBe(item.suggestedAction);
    }
    const broken = queue.find(i => i.kind === 'broken-link');
    expect(broken).toBeDefined();
    expect(broken!.line).toBeGreaterThan(0);
    expect(broken!.proof.context).toContain('Missing Note');
  });

  it('is deterministic and sorted by kind then path', () => {
    const a = buildQueue(scan, { now, staleDays: 90 });
    const b = buildQueue(scan, { now, staleDays: 90 });
    expect(a.map(i => i.id)).toEqual(b.map(i => i.id));
    const order = a.map(i => i.kind);
    const rank = { 'broken-link': 0, 'unreviewed-note': 1, 'stale-note': 1, 'orphan-note': 3 } as const;
    for (let i = 1; i < order.length; i++) expect(rank[order[i]]).toBeGreaterThanOrEqual(rank[order[i - 1]]);
  });

  it('respects limit', () => {
    const queue = buildQueue(scan, { now, staleDays: 90, limit: 2 });
    expect(queue).toHaveLength(2);
  });

  it('produces unique ids', () => {
    const queue = buildQueue(scan, { now, staleDays: 90 });
    expect(new Set(queue.map(i => i.id)).size).toBe(queue.length);
  });
});

describe('stale/unreviewed dedup', () => {
  it('merges stale and unreviewed issues for the same note into one item', () => {
    const queue = buildQueue(scan, { now, staleDays: 90 });
    const beta = queue.filter(i => i.path === 'Projects/Beta.md');
    expect(beta).toHaveLength(1);
    expect(beta[0].reason).toMatch(/Not reviewed/);
    expect(beta[0].reason).toMatch(/No reviewed date/);
  });
});
