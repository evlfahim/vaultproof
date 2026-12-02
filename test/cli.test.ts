import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CLI = path.resolve('dist/cli/index.js');
const FIXTURE = path.resolve('test/fixtures/vault');

function run(args: string[]): string {
  return execFileSync('node', [CLI, ...args], { encoding: 'utf8' });
}

describe('CLI', () => {
  let tmp: string;
  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-cli-'));
    fs.cpSync(FIXTURE, tmp, { recursive: true });
  });
  afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('scan prints summary', () => {
    const out = run(['scan', tmp]);
    expect(out).toContain('notes: 5');
  });

  it('queue prints items with proof', () => {
    const out = run(['queue', tmp]);
    expect(out).toContain('[broken-link]');
    expect(out).toContain('reason:');
  });

  it('dry-run does not modify files', () => {
    const before = fs.readFileSync(path.join(tmp, 'Welcome.md'), 'utf8');
    const out = run(['dry-run', tmp]);
    expect(out).toContain('dry-run:');
    expect(fs.readFileSync(path.join(tmp, 'Welcome.md'), 'utf8')).toBe(before);
  });

  it('apply stamps reviewed and undo restores', () => {
    const before = fs.readFileSync(path.join(tmp, 'Daily/2026-12-01.md'), 'utf8');
    const out = run(['apply', tmp]);
    expect(out).toContain('applied');
    const after = fs.readFileSync(path.join(tmp, 'Daily/2026-12-01.md'), 'utf8');
    expect(after).not.toBe(before);
    expect(after).toMatch(/reviewed: \d{4}-\d{2}-\d{2}/);
    const undoOut = run(['undo', tmp]);
    expect(undoOut).toContain('restored');
    expect(fs.readFileSync(path.join(tmp, 'Daily/2026-12-01.md'), 'utf8')).toBe(before);
  });

  it('json output is valid', () => {
    const out = run(['queue', tmp, '--json']);
    const parsed = JSON.parse(out);
    expect(Array.isArray(parsed)).toBe(true);
  });
});
