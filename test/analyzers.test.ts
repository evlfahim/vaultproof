import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { scanVault, analyzeVault, analyzeBrokenLinks, analyzeStaleNotes, analyzeUnreviewedNotes, analyzeOrphans } from '../src/core/index.js';

const fixture = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/vault');
const scan = scanVault(fixture);
const now = new Date('2026-12-03T00:00:00Z');

describe('analyzers', () => {
  it('detects broken links with line numbers', () => {
    const issues = analyzeBrokenLinks(scan);
    expect(issues).toHaveLength(1);
    expect(issues[0].path).toBe('Welcome.md');
    expect(issues[0].line).toBeGreaterThan(0);
    expect(issues[0].reason).toContain('Missing Note');
  });

  it('detects stale notes beyond threshold', () => {
    const issues = analyzeStaleNotes(scan, { now, staleDays: 90 });
    const paths = issues.map(i => i.path);
    expect(paths).toContain('Projects/Alpha.md');
    expect(paths).toContain('Archive/Old.md');
    expect(paths).toContain('Projects/Beta.md');
    expect(paths).not.toContain('Welcome.md');
  });

  it('detects unreviewed notes', () => {
    const issues = analyzeUnreviewedNotes(scan);
    const paths = issues.map(i => i.path);
    expect(paths).toContain('Daily/2026-12-01.md');
    expect(paths).toContain('Projects/Beta.md');
    expect(paths).not.toContain('Welcome.md');
  });

  it('detects orphans', () => {
    const issues = analyzeOrphans(scan);
    const paths = issues.map(i => i.path);
    expect(paths).toContain('Archive/Old.md');
    expect(paths).not.toContain('Welcome.md');
  });

  it('analyzeVault aggregates all issue kinds', () => {
    const issues = analyzeVault(scan, { now, staleDays: 90 });
    const kinds = new Set(issues.map(i => i.kind));
    expect(kinds).toContain('broken-link');
    expect(kinds).toContain('stale-note');
    expect(kinds).toContain('unreviewed-note');
    expect(kinds).toContain('orphan-note');
  });
});
