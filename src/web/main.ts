import { CORE_VERSION } from '../core/index.js';

const app = document.getElementById('app');
if (app) {
  app.innerHTML = `<h1>VaultProof</h1><p>Core v${CORE_VERSION} — dashboard coming in step 8.</p>`;
}
