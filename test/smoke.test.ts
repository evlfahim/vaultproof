import { describe, it, expect } from 'vitest';
import { CORE_VERSION, scanVault } from '../src/core/index.js';

describe('core scaffold', () => {
  it('exposes a version and a scan stub', () => {
    expect(CORE_VERSION).toBe('0.1.0');
    expect(scanVault('/tmp/x').root).toBe('/tmp/x');
  });
});
