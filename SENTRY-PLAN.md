# VaultProof

> A local-first vault tidy-up tool that turns graph noise, stale links and unreviewed notes into a one-click queue where every item carries proof and a safe action.

Task: VaultProof: local-first vault proof that turns graph, stale links and unreviewed notes into a one-click tidy queue with proof; better than graph views by ending in actions, later an Obsidian plugin #obsidian #web _(idea from Jarvis)_

## Why it is better than what exists
- Obsidian graph view: shows connections but does not end in tidy actions
- Broken-link checkers: report problems without review/staleness context
- Manual note review: no evidence, no queue, no proof of what changed
- AI summaries: opaque suggestions without file-level proof and local control

## Features
- Local-first scan of notes, wikilinks, frontmatter and review dates
- Detects broken links, stale/unreviewed notes, orphans and overdue review items
- One-click tidy queue with per-item proof: file, line/context, reason, suggested action
- Safe apply with dry-run, backup and undo for link fixes, review stamps and archive/defer
- CLI plus local web dashboard for triage and batch actions
- Core logic separated from UI so it can be wrapped as an Obsidian plugin
- No network or paid services required; deterministic output and testable fixtures

## Stack
TypeScript/Node core library, Vitest tests, local web UI (Vite/vanilla TS), optional Obsidian plugin wrapper

## Becoming a plugin
Obsidian plugin: keep core in src/core with no Obsidian imports; plugin adapter reads vault via Obsidian API, renders queue in a sidebar/modal, and calls the same queue/action engine

## Steps
- [x] 1. Initialize npm TypeScript project with Vitest and a src/core + src/cli + src/web layout
- [x] 2. Add vault fixture vault and failing tests for scanning notes and links
- [x] 3. Implement scanner: files, frontmatter, wikilinks, timestamps and review metadata
- [x] 4. Implement analyzers for broken links, stale notes, unreviewed notes and orphans
- [x] 5. Build queue builder that emits items with proof (path, line/context, reason, suggested action)
- [x] 6. Add CLI commands: scan, queue, dry-run, apply, undo
- [x] 7. Implement safe apply with backup/undo and dry-run output
- [x] 8. Add local web dashboard showing queue, proof and one-click actions
- [x] 9. Add settings for thresholds, excluded folders and action preferences
- [x] 10. Add Obsidian plugin skeleton that imports core and exposes queue command/sidebar
- [x] 11. Add end-to-end tests over fixture vault and verify CLI/web/plugin boundaries
- [x] 12. Write README with how to run locally, how to test, and how to package/install the Obsidian plugin
- [ ] 13. Make 'scan'/'queue'/etc. exit non-zero with a clear error when the vault path is missing or not a directory
- [ ] 14. Reload .vaultproof.json per request (or watch it) so settings edits are picked up by the web server
- [ ] 15. Deduplicate stale/unreviewed items for the same note into one queue entry with combined reasons
- [ ] 16. Handle EADDRINUSE with a clean error message and exit code instead of an unhandled error event
