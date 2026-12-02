import type { VaultScanResult, Note } from './index.js';
import { analyzeVault, type Issue, type AnalyzerOptions } from './analyzers.js';

export type QueueItemKind = Issue['kind'];

export interface QueueItem {
  id: string;
  kind: QueueItemKind;
  path: string;
  line?: number;
  context?: string;
  reason: string;
  suggestedAction: string;
  proof: {
    file: string;
    line?: number;
    context?: string;
    reason: string;
    suggestedAction: string;
  };
}

export interface QueueOptions extends AnalyzerOptions {
  limit?: number;
  skipOrphans?: boolean;
}

function contextFor(note: Note | undefined, line: number | undefined): string | undefined {
  if (!note || line === undefined) return undefined;
  const lines = note.body.split(/\r?\n/);
  const raw = lines[line - 1];
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 200 ? trimmed.slice(0, 197) + '...' : trimmed;
}

function hashId(parts: (string | number | undefined)[]): string {
  const s = parts.filter(p => p !== undefined).join('|');
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return `q-${h.toString(36)}`;
}

const KIND_ORDER: Record<QueueItemKind, number> = {
  'broken-link': 0,
  'unreviewed-note': 1,
  'stale-note': 1,
  'orphan-note': 3,
};

export function buildQueue(scan: VaultScanResult, opts: QueueOptions = {}): QueueItem[] {
  const rawIssues = analyzeVault(scan, opts).filter(i => !(opts.skipOrphans && i.kind === 'orphan-note'));
  // Merge stale-note + unreviewed-note for the same note into one entry
  const merged = new Map<string, Issue[]>();
  const rest: Issue[] = [];
  for (const issue of rawIssues) {
    if (issue.kind === 'stale-note' || issue.kind === 'unreviewed-note') {
      const key = issue.path;
      const arr = merged.get(key);
      if (arr) arr.push(issue); else merged.set(key, [issue]);
    } else rest.push(issue);
  }
  const issues: Issue[] = [...rest];
  for (const [path, group] of merged) {
    if (group.length === 1) { issues.push(group[0]); continue; }
    const stale = group.find(g => g.kind === 'stale-note');
    const unreviewed = group.find(g => g.kind === 'unreviewed-note');
    const reasons = group.map(g => g.reason);
    issues.push({
      kind: 'stale-note',
      path,
      reason: reasons.join('; '),
      suggestedAction: stale?.suggestedAction ?? unreviewed?.suggestedAction ?? 'Review the note',
    });
  }
  const byPath = new Map(scan.notes.map(n => [n.path, n]));
  const items: QueueItem[] = issues.map(issue => {
    const note = byPath.get(issue.path);
    const context = issue.context ?? contextFor(note, issue.line);
    const id = hashId([issue.kind, issue.path, issue.line, issue.context]);
    return {
      id,
      kind: issue.kind,
      path: issue.path,
      line: issue.line,
      context,
      reason: issue.reason,
      suggestedAction: issue.suggestedAction,
      proof: {
        file: issue.path,
        line: issue.line,
        context,
        reason: issue.reason,
        suggestedAction: issue.suggestedAction,
      },
    };
  });
  items.sort((a, b) =>
    KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
    a.path.localeCompare(b.path) ||
    (a.line ?? 0) - (b.line ?? 0)
  );
  const limited = opts.limit !== undefined ? items.slice(0, opts.limit) : items;
  return limited;
}
