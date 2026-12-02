import type { VaultScanResult, Note } from './index.js';

export type IssueKind = 'broken-link' | 'stale-note' | 'unreviewed-note' | 'orphan-note';

export interface Issue {
  kind: IssueKind;
  path: string;
  line?: number;
  reason: string;
  suggestedAction: string;
  context?: string;
}

export interface AnalyzerOptions {
  now?: Date;
  staleDays?: number; // notes not reviewed within this many days are stale
}

const DAY_MS = 24 * 60 * 60 * 1000;

function daysSince(d: Date, now: Date): number {
  return Math.floor((now.getTime() - d.getTime()) / DAY_MS);
}

export function analyzeBrokenLinks(scan: VaultScanResult): Issue[] {
  const issues: Issue[] = [];
  for (const note of scan.notes) {
    for (const link of note.links) {
      if (link.resolvedPath === null) {
        issues.push({
          kind: 'broken-link',
          path: note.path,
          line: link.line,
          reason: `Link target "${link.target}" does not resolve to any note in the vault`,
          suggestedAction: `Fix or remove the link to "${link.target}"`,
          context: link.target,
        });
      }
    }
  }
  return issues;
}

export function analyzeStaleNotes(scan: VaultScanResult, opts: AnalyzerOptions = {}): Issue[] {
  const now = opts.now ?? new Date();
  const staleDays = opts.staleDays ?? 90;
  const issues: Issue[] = [];
  for (const note of scan.notes) {
    const ref = note.reviewed ?? note.created ?? note.mtime;
    const age = daysSince(ref, now);
    if (age >= staleDays) {
      issues.push({
        kind: 'stale-note',
        path: note.path,
        reason: `Not reviewed in ${age} days (threshold ${staleDays})`,
        suggestedAction: 'Review and stamp the note with a fresh reviewed date',
      });
    }
  }
  return issues;
}

export function analyzeUnreviewedNotes(scan: VaultScanResult): Issue[] {
  const issues: Issue[] = [];
  for (const note of scan.notes) {
    if (note.reviewed === null) {
      issues.push({
        kind: 'unreviewed-note',
        path: note.path,
        reason: 'No reviewed date in frontmatter',
        suggestedAction: 'Add a reviewed date or archive the note',
      });
    }
  }
  return issues;
}

export function analyzeOrphans(scan: VaultScanResult): Issue[] {
  const inbound = new Map<string, number>();
  for (const note of scan.notes) {
    for (const link of note.links) {
      if (link.resolvedPath) inbound.set(link.resolvedPath, (inbound.get(link.resolvedPath) ?? 0) + 1);
    }
  }
  const issues: Issue[] = [];
  for (const note of scan.notes) {
    const inCount = inbound.get(note.path) ?? 0;
    const outCount = note.links.filter(l => l.resolvedPath).length;
    if (inCount === 0 && outCount === 0) {
      issues.push({
        kind: 'orphan-note',
        path: note.path,
        reason: 'Note has no inbound or outbound links',
        suggestedAction: 'Link it from a related note or archive it',
      });
    } else if (inCount === 0) {
      issues.push({
        kind: 'orphan-note',
        path: note.path,
        reason: 'Note has no inbound links',
        suggestedAction: 'Add a link to it from a related note',
      });
    }
  }
  return issues;
}

export function analyzeVault(scan: VaultScanResult, opts: AnalyzerOptions = {}): Issue[] {
  return [
    ...analyzeBrokenLinks(scan),
    ...analyzeStaleNotes(scan, opts),
    ...analyzeUnreviewedNotes(scan),
    ...analyzeOrphans(scan),
  ];
}
