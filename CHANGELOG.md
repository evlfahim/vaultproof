# Changelog

All notable changes to this project are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-12-03

First public skeleton of VaultProof.

### Added

- Local-first scanner for notes, wikilinks, frontmatter and review dates
- Analyzers for broken links, stale notes, unreviewed notes, orphans and overdue review items
- One-click tidy queue with per-item proof (path, line/context, reason, suggested action)
- Safe apply with dry-run, backup and undo for link fixes, review stamps and archive/defer
- CLI commands: scan, queue, dry-run, apply, undo, settings (with `--json`, `--stale-days`, `--limit`)
- Local web dashboard with queue, proof blocks, summary stats and one-click actions
- Settings via `.vaultproof.json` (staleDays, excludeFolders, action preferences), reloaded per request
- Obsidian plugin skeleton (`plugin/`) exposing a "Show tidy queue" command and sidebar view
- Deduped stale/unreviewed items for the same note into a single queue entry
- Clean CLI errors for missing/non-directory vault paths; clean EADDRINUSE handling in the web server
