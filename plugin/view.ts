import { ItemView, WorkspaceLeaf } from 'obsidian';
import type VaultProofPlugin from './main.js';

export const VIEW_TYPE = 'vaultproof-queue';

export class VaultProofView extends ItemView {
  plugin: VaultProofPlugin;

  constructor(leaf: WorkspaceLeaf, plugin: VaultProofPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string { return VIEW_TYPE; }
  getDisplayText(): string { return 'VaultProof'; }
  getIcon(): string { return 'check-check'; }

  async onOpen(): Promise<void> { await this.render(); }
  async onClose(): Promise<void> {}

  async render(): Promise<void> {
    const root = this.contentEl;
    root.empty();
    root.createEl('h3', { text: 'VaultProof tidy queue' });

    const bar = root.createDiv({ cls: 'vaultproof-bar' });
    const refresh = bar.createEl('button', { text: 'Refresh' });
    const dryRun = bar.createEl('button', { text: 'Dry-run' });
    const apply = bar.createEl('button', { text: 'Apply' });
    const undo = bar.createEl('button', { text: 'Undo' });
    refresh.addEventListener('click', () => { void this.render(); });
    dryRun.addEventListener('click', () => { void this.plugin.apply(true).then(() => this.render()); });
    apply.addEventListener('click', () => { void this.plugin.apply(false).then(() => this.render()); });
    undo.addEventListener('click', () => { void this.plugin.undo().then(() => this.render()); });

    let queue;
    try {
      queue = this.plugin.queue();
    } catch (err) {
      root.createEl('p', { text: `Scan failed: ${(err as Error).message}` });
      return;
    }

    root.createEl('p', { text: `${queue.length} item(s)` });
    for (const item of queue) {
      const card = root.createDiv({ cls: 'vaultproof-item' });
      card.createEl('div', { cls: 'vaultproof-kind', text: item.kind });
      card.createEl('div', { cls: 'vaultproof-path', text: item.path + (item.line ? `:${item.line}` : '') });
      card.createEl('div', { cls: 'vaultproof-reason', text: item.reason });
      if (item.context) card.createEl('pre', { cls: 'vaultproof-context', text: item.context });
      card.createEl('div', { cls: 'vaultproof-action', text: `→ ${item.suggestedAction}` });
    }
  }
}
