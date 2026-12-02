import fs from 'node:fs';
import path from 'node:path';

export interface VaultProofSettings {
  staleDays: number;
  excludeFolders: string[];
  actions: {
    stampReviewed: boolean; // auto-stamp reviewed date on unreviewed/stale notes
    skipOrphans: boolean;   // exclude orphan-note items from the queue
  };
}

export const DEFAULT_SETTINGS: VaultProofSettings = {
  staleDays: 90,
  excludeFolders: [],
  actions: { stampReviewed: true, skipOrphans: false },
};

export const SETTINGS_FILE = '.vaultproof.json';

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every(x => typeof x === 'string');
}

export function normalizeSettings(raw: unknown): VaultProofSettings {
  const out: VaultProofSettings = {
    staleDays: DEFAULT_SETTINGS.staleDays,
    excludeFolders: [],
    actions: { ...DEFAULT_SETTINGS.actions },
  };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  if (typeof r.staleDays === 'number' && Number.isFinite(r.staleDays) && r.staleDays > 0) out.staleDays = r.staleDays;
  if (isStringArray(r.excludeFolders)) out.excludeFolders = r.excludeFolders.map(s => s.replace(/^\/+|\/+$/g, '')).filter(Boolean);
  if (r.actions && typeof r.actions === 'object') {
    const a = r.actions as Record<string, unknown>;
    if (typeof a.stampReviewed === 'boolean') out.actions.stampReviewed = a.stampReviewed;
    if (typeof a.skipOrphans === 'boolean') out.actions.skipOrphans = a.skipOrphans;
  }
  return out;
}

export function loadSettings(root: string): VaultProofSettings {
  const file = path.join(root, SETTINGS_FILE);
  if (!fs.existsSync(file)) return { ...DEFAULT_SETTINGS, actions: { ...DEFAULT_SETTINGS.actions } };
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    return normalizeSettings(raw);
  } catch {
    return { ...DEFAULT_SETTINGS, actions: { ...DEFAULT_SETTINGS.actions } };
  }
}

export function saveSettings(root: string, settings: VaultProofSettings): string {
  const file = path.join(root, SETTINGS_FILE);
  fs.writeFileSync(file, JSON.stringify(normalizeSettings(settings), null, 2) + '\n');
  return file;
}

export function isExcluded(relPath: string, excludeFolders: string[]): boolean {
  return excludeFolders.some(f => relPath === f || relPath.startsWith(f + '/'));
}
