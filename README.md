# VaultProof

Local-first vault tidy-up tool. It scans a folder of Markdown notes (Obsidian-style vault), finds graph noise, stale links and unreviewed notes, and turns them into a one-click tidy queue where every item carries proof (file, line/context, reason, suggested action) and a safe action.

No network, no paid services. Deterministic output. Core logic is separated from the UI so it can be wrapped as an Obsidian plugin.

## Features

- Local-first scan of notes, wikilinks, frontmatter and review dates
- Detects broken links, stale/unreviewed notes, orphans and overdue review items
- One-click tidy queue with per-item proof: path, line/context, reason, suggested action
- Safe apply with dry-run, backup and undo for link fixes, review stamps and archive/defer
- CLI plus local web dashboard for triage and batch actions
- Core logic (`src/core`) has no Obsidian imports — plugin-ready

## Requirements

- Node.js 20+
- npm

## Install

```bash
npm install
npm run build
```

## Run locally

### CLI

```bash
# scan a vault and print a summary
node dist/cli/index.js scan /path/to/vault

# print the tidy queue with proof
node dist/cli/index.js queue /path/to/vault

# dry-run: show what apply would change (no writes)
node dist/cli/index.js dry-run /path/to/vault

# apply safe changes (writes backup to .vaultproof-backup/<timestamp>/)
node dist/cli/index.js apply /path/to/vault

# undo the last apply
node dist/cli/index.js undo /path/to/vault

# show effective settings (.vaultproof.json)
node dist/cli/index.js settings /path/to/vault
```

Options: `--json`, `--stale-days N`, `--limit N`.

If installed globally (`npm link` or `npm install -g .`), the `vaultproof` binary is available instead of `node dist/cli/index.js`.

### Web dashboard

```bash
npm run build:web   # build the client into dist/web/client
npm run serve:web -- /path/to/vault
# or: PORT=4173 VAULT_ROOT=/path/to/vault node dist/web/server.js
```

Then open http://localhost:4173/ (default port 4173, override with `PORT`).

The dashboard shows the queue with proof blocks, summary stats, and one-click Refresh / Dry-run / Apply / Undo actions.

### Settings

Create `.vaultproof.json` in the vault root:

```json
{
  "staleDays": 90,
  "excludeFolders": ["Archive"],
  "actions": { "stampReviewed": true, "skipOrphans": true }
}
```

- `staleDays` — notes older than this many days are flagged stale
- `excludeFolders` — folders skipped during scan
- `actions.stampReviewed` — apply stamps the reviewed date on auto-stampable items
- `actions.skipOrphans` — hide orphan items from the queue

## Test

```bash
npm test            # full vitest suite
npm run typecheck   # tsc --noEmit
npm run build       # build core/cli/web to dist/
npm run build:web   # build web client
npm run typecheck:plugin
npm run build:plugin
```

Tests use a fixture vault under `test/fixtures/vault` and create temporary files/databases in the OS temp folder.

## Project layout

```
src/core/    scanner, analyzers, queue builder, apply/undo, settings (no Obsidian imports)
src/cli/     CLI entry point
src/web/     local web dashboard (server + client)
plugin/      Obsidian plugin skeleton (imports src/core)
test/        vitest tests + fixture vault
```

## Obsidian plugin

The plugin lives in `plugin/` and bundles `src/core` with esbuild. It exposes a "Show tidy queue" command and ribbon icon that opens a right-sidebar view rendering the queue with proof blocks and Refresh / Dry-run / Apply / Undo buttons.

### Build

```bash
npm run build:plugin
```

This produces `plugin/dist/main.js`, `plugin/dist/manifest.json` and `plugin/dist/styles.css`.

### Install

1. Build the plugin (`npm run build:plugin`).
2. Copy `plugin/dist/main.js`, `plugin/dist/manifest.json` and `plugin/dist/styles.css` into your vault's `.obsidian/plugins/vaultproof/` folder.
3. In Obsidian, enable the **VaultProof** community plugin under Settings → Community plugins.
4. Run the command palette command **Show tidy queue** (or click the ribbon icon) to open the sidebar.

### Packaging

To package a release, zip the three files from `plugin/dist/` (`main.js`, `manifest.json`, `styles.css`) — that is the complete plugin. The plugin has no runtime dependencies beyond the Obsidian API (`obsidian` is external).

## License

MIT
