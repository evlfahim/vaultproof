import { Plugin, Notice, WorkspaceLeaf } from 'obsidian';
import { scanVault, buildQueue, applyQueue, undoLastApply, loadSettings, type VaultScanResult, type QueueItem } from '../src/core/index.js';
import { VaultProofView, VIEW_TYPE } from './view.js';

export class VaultProofPlugin extends Plugin {
  async onload(): Promise<void> {
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new VaultProofView(leaf, this));

    this.addCommand({
      id: 'show-tidy-queue',
      name: 'Show tidy queue',
      callback: () => { void this.activateView(); },
    });

    this.addRibbonIcon('check-check', 'VaultProof tidy queue', () => { void this.activateView(); });
  }

  async activateView(): Promise<void> {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      leaf = workspace.getRightLeaf(false) ?? workspace.getLeaf('tab');
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    workspace.revealLeaf(leaf);
  }

  vaultRoot(): string {
    // Obsidian adapter exposes the absolute vault path
    const adapter = (this.app as any).vault?.adapter;
    if (adapter && typeof adapter.getBasePath === 'function') return adapter.getBasePath();
    return (this.app as any).vault?.getRoot?.() ?? '';
  }

  scan(): VaultScanResult {
    const root = this.vaultRoot();
    const settings = loadSettings(root);
    return scanVault(root, { excludeFolders: settings.excludeFolders });
  }

  queue(): QueueItem[] {
    const root = this.vaultRoot();
    const settings = loadSettings(root);
    const scan = scanVault(root, { excludeFolders: settings.excludeFolders });
    return buildQueue(scan, { staleDays: settings.staleDays, skipOrphans: settings.actions.skipOrphans });
  }

  async apply(dryRun: boolean): Promise<void> {
    const root = this.vaultRoot();
    const settings = loadSettings(root);
    const scan = scanVault(root, { excludeFolders: settings.excludeFolders });
    const queue = buildQueue(scan, { staleDays: settings.staleDays, skipOrphans: settings.actions.skipOrphans });
    const result = applyQueue(scan, queue, { dryRun, stampReviewed: settings.actions.stampReviewed });
    const msg = dryRun
      ? `Dry-run: ${result.applied.length} change(s), ${result.skipped.length} manual`
      : `Applied ${result.applied.length} change(s), ${result.skipped.length} manual`;
    new Notice(msg);
  }

  async undo(): Promise<void> {
    const root = this.vaultRoot();
    const { restored } = undoLastApply(root);
    new Notice(restored.length ? `Undid ${restored.length} file(s)` : 'Nothing to undo');
  }
}

export default VaultProofPlugin;
