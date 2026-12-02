import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanVault, buildQueue, loadSettings, saveSettings, normalizeSettings, DEFAULT_SETTINGS } from '../src/core/index.js';

let tmp: string;
beforeEach(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-settings-')); });
afterEach(() => { fs.rmSync(tmp, { recursive: true, force: true }); });

describe('settings', () => {
  it('returns defaults when no settings file', () => {
    expect(loadSettings(tmp)).toEqual(DEFAULT_SETTINGS);
  });
  it('loads and normalizes a settings file', () => {
    fs.writeFileSync(path.join(tmp, '.vaultproof.json'), JSON.stringify({ staleDays: 30, excludeFolders: ['/Archive/'], actions: { stampReviewed: false, skipOrphans: true } }));
    const s = loadSettings(tmp);
    expect(s.staleDays).toBe(30);
    expect(s.excludeFolders).toEqual(['Archive']);
    expect(s.actions.stampReviewed).toBe(false);
    expect(s.actions.skipOrphans).toBe(true);
  });
  it('falls back to defaults on invalid JSON', () => {
    fs.writeFileSync(path.join(tmp, '.vaultproof.json'), 'not json');
    expect(loadSettings(tmp)).toEqual(DEFAULT_SETTINGS);
  });
  it('saveSettings writes a normalized file', () => {
    saveSettings(tmp, { staleDays: 10, excludeFolders: ['a','b'], actions: { stampReviewed: true, skipOrphans: false } });
    expect(loadSettings(tmp).staleDays).toBe(10);
  });
  it('scanVault excludes folders', () => {
    fs.mkdirSync(path.join(tmp, 'Archive'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'a.md'), '# a');
    fs.writeFileSync(path.join(tmp, 'Archive', 'b.md'), '# b');
    const scan = scanVault(tmp, { excludeFolders: ['Archive'] });
    expect(scan.notes.map(n => n.path)).toEqual(['a.md']);
  });
  it('buildQueue skips orphans when skipOrphans', () => {
    fs.writeFileSync(path.join(tmp, 'lonely.md'), '# lonely');
    const scan = scanVault(tmp);
    const all = buildQueue(scan);
    const skip = buildQueue(scan, { skipOrphans: true });
    expect(all.some(i => i.kind === 'orphan-note')).toBe(true);
    expect(skip.some(i => i.kind === 'orphan-note')).toBe(false);
  });
  it('normalizeSettings handles garbage', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({ staleDays: -1 }).staleDays).toBe(DEFAULT_SETTINGS.staleDays);
  });
});
