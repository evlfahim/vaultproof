export const CORE_VERSION = '0.1.0';

export interface VaultScanResult {
  root: string;
  noteCount: number;
}

export function scanVault(root: string): VaultScanResult {
  return { root, noteCount: 0 };
}
