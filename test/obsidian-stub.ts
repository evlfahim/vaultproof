export class Plugin {
  app: any; manifest: any;
  constructor(app?: any, manifest?: any) { this.app = app; this.manifest = manifest; }
  addCommand(_c: any) {}
  addRibbonIcon(_i: string, _t: string, _cb: () => void) {}
  registerView(_t: string, _f: any) {}
}
export class ItemView {
  app: any; leaf: any; containerEl: any; contentEl: any;
  constructor(leaf: any) {
    this.leaf = leaf; this.app = leaf?.app;
    const mk = (): any => ({
      empty() {}, createEl(_t: string, opts?: any) { return { addEventListener() {}, createEl: mk(), createDiv: mk() }; },
      createDiv(_o?: any) { return { addEventListener() {}, createEl: mk(), createDiv: mk() }; },
    });
    this.containerEl = mk(); this.contentEl = mk();
  }
  getViewType() { return ''; }
  getDisplayText() { return ''; }
  getIcon() { return ''; }
  async onOpen() {}
  async onClose() {}
}
export class Notice { constructor(_m: string) {} }
export class WorkspaceLeaf {}
