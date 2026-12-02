#!/usr/bin/env node
import fs from 'node:fs';
import { CORE_VERSION, scanVault, buildQueue, applyQueue, undoLastApply, loadSettings } from '../core/index.js';

function usage(): never {
  console.error(`vaultproof ${CORE_VERSION}
Usage:
  vaultproof scan <vault>            Scan vault and print summary
  vaultproof queue <vault>           Print tidy queue with proof
  vaultproof dry-run <vault>         Show what apply would change
  vaultproof apply <vault>           Apply safe changes (backup + stamp reviewed)
  vaultproof undo <vault>            Undo the last apply
  vaultproof settings <vault>        Show effective settings (from .vaultproof.json)
Options: --stale-days N --limit N --json`);
  process.exit(2);
}

function parseArgs(argv: string[]): { cmd: string; root: string; opts: { staleDays?: number; limit?: number; json: boolean } } {
  const [cmd, ...rest] = argv;
  if (!cmd || cmd === '--help' || cmd === '-h') usage();
  const opts: { staleDays?: number; limit?: number; json: boolean } = { json: false };
  let root: string | undefined;
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === '--json') opts.json = true;
    else if (a === '--stale-days') opts.staleDays = Number(rest[++i]);
    else if (a === '--limit') opts.limit = Number(rest[++i]);
    else if (!a.startsWith('--') && !root) root = a;
    else usage();
  }
  if (!root) usage();
  return { cmd, root, opts };
}

const { cmd, root, opts } = parseArgs(process.argv.slice(2));

function fail(msg: string): never {
  console.error(`error: ${msg}`);
  process.exit(1);
}
let rootStat: fs.Stats;
try {
  rootStat = fs.statSync(root);
} catch {
  fail(`vault path not found: ${root}`);
}
if (!rootStat!.isDirectory()) fail(`vault path is not a directory: ${root}`);
const settings = loadSettings(root);
const staleDays = opts.staleDays ?? settings.staleDays;
const scan = scanVault(root, { excludeFolders: settings.excludeFolders });

if (cmd === 'scan') {
  if (opts.json) {
    console.log(JSON.stringify({ root: scan.root, noteCount: scan.noteCount, scannedAt: scan.scannedAt, notes: scan.notes.map(n => ({ path: n.path, links: n.links.length, reviewed: n.reviewed, mtime: n.mtime })) }, null, 2));
  } else {
    console.log(`vaultproof ${CORE_VERSION} — scanned ${scan.root}`);
    console.log(`notes: ${scan.noteCount}`);
    for (const n of scan.notes) console.log(`  ${n.path}  links=${n.links.length}  reviewed=${n.reviewed ? n.reviewed.toISOString().slice(0, 10) : 'none'}`);
  }
} else if (cmd === 'queue') {
  const queue = buildQueue(scan, { staleDays, limit: opts.limit, skipOrphans: settings.actions.skipOrphans });
  if (opts.json) {
    console.log(JSON.stringify(queue, null, 2));
  } else {
    console.log(`queue: ${queue.length} item(s)`);
    for (const item of queue) {
      console.log(`\n[${item.kind}] ${item.path}${item.line ? `:${item.line}` : ''}`);
      console.log(`  reason: ${item.reason}`);
      console.log(`  action: ${item.suggestedAction}`);
      if (item.context) console.log(`  context: ${item.context}`);
    }
  }
} else if (cmd === 'dry-run') {
  const queue = buildQueue(scan, { staleDays, limit: opts.limit, skipOrphans: settings.actions.skipOrphans });
  const result = applyQueue(scan, queue, { dryRun: true, stampReviewed: settings.actions.stampReviewed });
  if (opts.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`dry-run: ${result.applied.length} change(s), ${result.skipped.length} skipped`);
    for (const c of result.applied) console.log(`  + ${c.path}: ${c.detail}`);
    for (const s of result.skipped) console.log(`  ~ ${s.path}: ${s.detail} (manual)`);
  }
} else if (cmd === 'apply') {
  const queue = buildQueue(scan, { staleDays, limit: opts.limit, skipOrphans: settings.actions.skipOrphans });
  const result = applyQueue(scan, queue, { stampReviewed: settings.actions.stampReviewed });
  if (opts.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`applied ${result.applied.length} change(s), skipped ${result.skipped.length}`);
    for (const c of result.applied) console.log(`  + ${c.path}: ${c.detail}`);
    for (const s of result.skipped) console.log(`  ~ ${s.path}: ${s.detail} (manual)`);
    if (result.backupDir) console.log(`backup: ${result.backupDir}`);
  }
} else if (cmd === 'settings') {
  if (opts.json) console.log(JSON.stringify(settings, null, 2));
  else {
    console.log(`settings for ${root}`);
    console.log(`  staleDays: ${settings.staleDays}`);
    console.log(`  excludeFolders: ${settings.excludeFolders.length ? settings.excludeFolders.join(', ') : '(none)'}`);
    console.log(`  actions.stampReviewed: ${settings.actions.stampReviewed}`);
    console.log(`  actions.skipOrphans: ${settings.actions.skipOrphans}`);
  }
} else if (cmd === 'undo') {
  const result = undoLastApply(scan.root);
  if (opts.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    if (result.backupDir === null) console.log('nothing to undo');
    else {
      console.log(`restored ${result.restored.length} file(s) from ${result.backupDir}`);
      for (const p of result.restored) console.log(`  - ${p}`);
    }
  }
} else {
  console.error(`unknown command: ${cmd}`);
  usage();
}
