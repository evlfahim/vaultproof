import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { scanVault } from '../src/core/index.js';

const fixture = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/vault');

describe('scanVault', () => {
  const result = scanVault(fixture);

  it('finds all markdown notes', () => {
    expect(result.notes).toHaveLength(5);
    expect(result.noteCount).toBe(5);
  });

  it('parses frontmatter fields', () => {
    const welcome = result.notes.find(n => n.path === 'Welcome.md')!;
    expect(welcome.frontmatter.title).toBe('Welcome');
    expect(welcome.frontmatter.created).toBe('2026-01-05');
    expect(welcome.frontmatter.reviewed).toBe('2026-11-20');
    expect(welcome.frontmatter.tags).toEqual(['meta']);
  });

  it('extracts wikilinks with line numbers', () => {
    const welcome = result.notes.find(n => n.path === 'Welcome.md')!;
    const targets = welcome.links.map(l => l.target);
    expect(targets).toContain('Projects/Alpha');
    expect(targets).toContain('Missing Note');
    expect(targets).toContain('Daily/2026-12-01');
    const alpha = welcome.links.find(l => l.target === 'Projects/Alpha')!;
    expect(alpha.line).toBeGreaterThan(0);
  });

  it('resolves links against the vault', () => {
    const alpha = result.notes.find(n => n.path === 'Projects/Alpha.md')!;
    const beta = alpha.links.find(l => l.target === 'Beta')!;
    expect(beta.resolvedPath).toBe('Projects/Beta.md');
    const missing = result.notes.find(n => n.path === 'Welcome.md')!.links.find(l => l.target === 'Missing Note')!;
    expect(missing.resolvedPath).toBeNull();
  });
});

describe('scanVault timestamps and review metadata', () => {
  const result = scanVault(fixture);

  it('parses created/reviewed dates and exposes mtime', () => {
    const welcome = result.notes.find(n => n.path === 'Welcome.md')!;
    expect(welcome.created?.toISOString().slice(0, 10)).toBe('2026-01-05');
    expect(welcome.reviewed?.toISOString().slice(0, 10)).toBe('2026-11-20');
    expect(welcome.mtime).toBeInstanceOf(Date);
    expect(welcome.sizeBytes).toBeGreaterThan(0);
  });

  it('leaves reviewed null when missing', () => {
    const daily = result.notes.find(n => n.path === 'Daily/2026-12-01.md')!;
    expect(daily.reviewed).toBeNull();
    expect(daily.frontmatter.tags).toEqual([]);
  });
});
