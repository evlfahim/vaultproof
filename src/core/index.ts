export const CORE_VERSION = '0.1.0';

export interface NoteLink {
  target: string;
  line: number;
  resolvedPath: string | null;
}

export interface Note {
  path: string; // vault-relative, posix separators
  frontmatter: Record<string, unknown>;
  links: NoteLink[];
  body: string;
}

export interface VaultScanResult {
  root: string;
  noteCount: number;
  notes: Note[];
}

import fs from 'node:fs';
import path from 'node:path';

function walk(dir: string, base: string, out: string[]): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full).split(path.sep).join('/');
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.')) continue;
      walk(full, base, out);
    } else if (entry.name.endsWith('.md')) {
      out.push(rel);
    }
  }
}

function parseFrontmatter(raw: string): { data: Record<string, unknown>; body: string } {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: raw };
  const data: Record<string, unknown> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    let val: unknown = kv[2].trim();
    if (val === '') val = null;
    else if (/^\[.*\]$/.test(val as string)) {
      val = (val as string).slice(1, -1).split(',').map(s => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
    } else {
      val = (val as string).replace(/^['"]|['"]$/g, '');
    }
    data[key] = val;
  }
  return { data, body: raw.slice(m[0].length) };
}

const LINK_RE = /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g;

export function scanVault(root: string): VaultScanResult {
  const absRoot = path.resolve(root);
  const files: string[] = [];
  if (!fs.existsSync(absRoot)) return { root: absRoot, noteCount: 0, notes: [] };
  walk(absRoot, absRoot, files);
  files.sort();

  const byPath = new Map<string, string>();
  const byBasename = new Map<string, string>();
  for (const f of files) {
    byPath.set(f, f);
    const base = path.basename(f, '.md');
    if (!byBasename.has(base)) byBasename.set(base, f);
  }

  const notes: Note[] = files.map(rel => {
    const raw = fs.readFileSync(path.join(absRoot, rel), 'utf8');
    const { data, body } = parseFrontmatter(raw);
    const lines = body.split(/\r?\n/);
    const links: NoteLink[] = [];
    lines.forEach((line, i) => {
      for (const m of line.matchAll(LINK_RE)) {
        const target = m[1].trim();
        const resolved = resolveLink(target, rel, byPath, byBasename);
        links.push({ target, line: i + 1, resolvedPath: resolved });
      }
    });
    return { path: rel, frontmatter: data, links, body };
  });

  return { root: absRoot, noteCount: notes.length, notes };
}

function resolveLink(target: string, fromPath: string, byPath: Map<string, string>, byBasename: Map<string, string>): string | null {
  const withExt = target.endsWith('.md') ? target : `${target}.md`;
  if (byPath.has(withExt)) return withExt;
  const fromDir = path.posix.dirname(fromPath);
  const candidate = fromDir === '.' ? withExt : `${fromDir}/${withExt}`;
  if (byPath.has(candidate)) return candidate;
  const base = path.posix.basename(withExt, '.md');
  return byBasename.get(base) ?? null;
}
