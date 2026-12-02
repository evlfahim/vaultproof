import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanVault, buildQueue, applyQueue, undoLastApply, planApply } from '../src/core/index.js';

const FIXTURE = path.resolve('test/fixtures/vault');

describe('apply', () => {
  let tmp: string;
  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-apply-'));
    fs.cpSync(FIXTURE, tmp, { recursive: true });
  });
  afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('dry-run reports changes without writing', () => {
    const scan = scanVault(tmp);
    const queue = buildQueue(scan);
    const before = fs.readFileSync(path.join(tmp, 'Daily/2026-12-01.md'), 'utf8');
    const result = applyQueue(scan, queue, { dryRun: true });
    expect(result.backupDir).toBeNull();
    expect(result.applied.length).toBeGreaterThan(0);
    expect(fs.readFileSync(path.join(tmp, 'Daily/2026-12-01.md'), 'utf8')).toBe(before);
    expect(fs.existsSync(path.join(tmp, '.vaultproof-backup'))).toBe(false);
  });

  it('apply writes backup + manifest, undo restores', () => {
    const scan = scanVault(tmp);
    const queue = buildQueue(scan);
    const target = 'Daily/2026-12-01.md';
    const before = fs.readFileSync(path.join(tmp, target), 'utf8');
    const result = applyQueue(scan, queue);
    expect(result.backupDir).not.toBeNull();
    expect(fs.existsSync(path.join(result.backupDir!, 'manifest.json'))).toBe(true);
    const after = fs.readFileSync(path.join(tmp, target), 'utf8');
    expect(after).not.toBe(before);
    expect(after).toMatch(/reviewed: \d{4}-\d{2}-\d{2}/);
    const undo = undoLastApply(tmp);
    expect(undo.restored).toContain(target);
    expect(fs.readFileSync(path.join(tmp, target), 'utf8')).toBe(before);
  });

  it('planApply separates auto-stampable from manual items', () => {
    const scan = scanVault(tmp);
    const queue = buildQueue(scan);
    const { changes, skipped } = planApply(scan, queue);
    for (const c of changes) expect(['unreviewed-note', 'stale-note']).toContain(c.kind);
    for (const s of skipped) expect(['broken-link', 'orphan-note']).toContain(s.kind);
  });

  it('apply is idempotent-ish: second apply reports already stamped', () => {
    const scan = scanVault(tmp);
    const queue = buildQueue(scan);
    applyQueue(scan, queue);
    const scan2 = scanVault(tmp);
    const queue2 = buildQueue(scan2);
    const result = applyQueue(scan2, queue2);
    // after stamping, unreviewed/stale items should be gone or already stamped
    for (const c of result.applied) expect(c.detail).toMatch(/reviewed set|already stamped/);
  });

  it('undo with no backup is a no-op', () => {
    const result = undoLastApply(tmp);
    expect(result.restored).toEqual([]);
    expect(result.backupDir).toBeNull();
  });
});
