import fs from 'node:fs';
import path from 'node:path';
import type { VaultScanResult } from './index.js';
import type { QueueItem } from './queue.js';

export interface ApplyChange {
  id: string;
  kind: QueueItem['kind'];
  path: string;
  action: string;
  detail: string;
}

export interface ApplyResult {
  applied: ApplyChange[];
  skipped: ApplyChange[];
  backupDir: string | null;
}

const BACKUP_DIR = '.vaultproof-backup';

function todayStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function stampReviewed(raw: string, dateStr: string): { raw: string; changed: boolean } {
  const m = raw.match(/^(---\r?\n)([\s\S]*?)(\r?\n---)/);
  if (!m) {
    // no frontmatter: prepend one
    return { raw: `---\nreviewed: ${dateStr}\n---\n${raw}`, changed: true };
  }
  const fm = m[2];
  if (/^reviewed:.*$/m.test(fm)) {
    const newFm = fm.replace(/^reviewed:.*$/m, `reviewed: ${dateStr}`);
    if (newFm === fm) return { raw, changed: false };
    return { raw: raw.replace(m[0], `${m[1]}${newFm}${m[3]}`), changed: true };
  }
  return { raw: raw.replace(m[0], `${m[1]}${fm}\nreviewed: ${dateStr}${m[3]}`), changed: true };
}

function autoAction(item: QueueItem): { action: string; detail: string } | null {
  if (item.kind === 'unreviewed-note' || item.kind === 'stale-note') {
    return { action: 'stamp-reviewed', detail: 'Set reviewed date to today' };
  }
  return null; // broken-link and orphan-note need human decision
}

export function planApply(scan: VaultScanResult, queue: QueueItem[], now: Date = new Date(), opts: { stampReviewed?: boolean } = {}): { changes: ApplyChange[]; skipped: ApplyChange[] } {
  const stampReviewed = opts.stampReviewed ?? true;
  const changes: ApplyChange[] = [];
  const skipped: ApplyChange[] = [];
  const byPath = new Map(scan.notes.map(n => [n.path, n]));
  for (const item of queue) {
    const note = byPath.get(item.path);
    const auto = stampReviewed ? autoAction(item) : null;
    if (!note || !auto) {
      skipped.push({ id: item.id, kind: item.kind, path: item.path, action: auto?.action ?? 'manual', detail: auto?.detail ?? item.suggestedAction });
      continue;
    }
    changes.push({ id: item.id, kind: item.kind, path: item.path, action: auto.action, detail: auto.detail });
  }
  return { changes, skipped };
}

export function applyQueue(scan: VaultScanResult, queue: QueueItem[], opts: { now?: Date; dryRun?: boolean; stampReviewed?: boolean } = {}): ApplyResult {
  const now = opts.now ?? new Date();
  const dateStr = todayStr(now);
  const { changes, skipped } = planApply(scan, queue, now, { stampReviewed: opts.stampReviewed });
  if (opts.dryRun) return { applied: changes, skipped, backupDir: null };

  const backupDir = path.join(scan.root, BACKUP_DIR, now.toISOString().replace(/[:.]/g, '-'));
  const applied: ApplyChange[] = [];
  if (changes.length > 0) fs.mkdirSync(backupDir, { recursive: true });

  const seen = new Set<string>();
  for (const change of changes) {
    const full = path.join(scan.root, change.path);
    if (!fs.existsSync(full)) continue;
    if (!seen.has(change.path)) {
      seen.add(change.path);
      const dest = path.join(backupDir, change.path);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(full, dest);
    }
    const raw = fs.readFileSync(full, 'utf8');
    const { raw: newRaw, changed } = stampReviewed(raw, dateStr);
    if (changed) {
      fs.writeFileSync(full, newRaw);
      applied.push({ ...change, detail: `reviewed set to ${dateStr}` });
    } else {
      applied.push({ ...change, detail: 'already stamped today' });
    }
  }

  if (applied.length > 0) {
    fs.writeFileSync(path.join(backupDir, 'manifest.json'), JSON.stringify({
      createdAt: now.toISOString(),
      dateStr,
      changes: applied,
    }, null, 2));
  } else {
    // nothing changed: remove empty backup dir
    fs.rmSync(backupDir, { recursive: true, force: true });
    return { applied, skipped, backupDir: null };
  }

  return { applied, skipped, backupDir };
}

export function undoLastApply(root: string): { restored: string[]; backupDir: string | null } {
  const backupRoot = path.join(root, BACKUP_DIR);
  if (!fs.existsSync(backupRoot)) return { restored: [], backupDir: null };
  const dirs = fs.readdirSync(backupRoot).filter(d => fs.statSync(path.join(backupRoot, d)).isDirectory()).sort();
  if (dirs.length === 0) return { restored: [], backupDir: null };
  const latest = dirs[dirs.length - 1];
  const backupDir = path.join(backupRoot, latest);
  const manifestPath = path.join(backupDir, 'manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { changes: [] };
  const restored: string[] = [];
  for (const change of manifest.changes ?? []) {
    const backupFile = path.join(backupDir, change.path);
    const target = path.join(root, change.path);
    if (fs.existsSync(backupFile)) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(backupFile, target);
      restored.push(change.path);
    }
  }
  fs.rmSync(backupDir, { recursive: true, force: true });
  return { restored, backupDir };
}
