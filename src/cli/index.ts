#!/usr/bin/env node
import { CORE_VERSION, scanVault } from '../core/index.js';

const root = process.argv[2] ?? '.';
const result = scanVault(root);
console.log(`vaultproof ${CORE_VERSION} — scanned ${result.root} (${result.noteCount} notes)`);
