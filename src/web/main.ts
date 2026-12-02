interface QueueItem {
  id: string; kind: string; path: string; line?: number; context?: string;
  reason: string; suggestedAction: string;
  proof: { file: string; line?: number; context?: string; reason: string; suggestedAction: string };
}
interface QueueResponse { queue: QueueItem[]; noteCount: number; scannedAt: string }

const $ = (id: string) => document.getElementById(id)!;
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]!));

function log(msg: string, cls = '') {
  const el = $('log');
  const div = document.createElement('div');
  div.className = cls;
  div.textContent = `${new Date().toLocaleTimeString()} — ${msg}`;
  el.prepend(div);
  while (el.children.length > 20) el.lastChild?.remove();
}

async function api<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(path, opts);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

async function load() {
  try {
    const data = await api<QueueResponse>('/api/queue');
    const version = await api<{ version: string; root: string }>('/api/version');
    $('version').textContent = `v${version.version}`;
    $('vault').textContent = version.root;
    const counts: Record<string, number> = {};
    for (const q of data.queue) counts[q.kind] = (counts[q.kind] ?? 0) + 1;
    $('summary').innerHTML = `
      <div class="stat"><div class="n">${data.noteCount}</div><div class="l">notes</div></div>
      <div class="stat"><div class="n">${data.queue.length}</div><div class="l">queue items</div></div>
      ${Object.entries(counts).map(([k, n]) => `<div class="stat"><div class="n">${n}</div><div class="l">${esc(k)}</div></div>`).join('')}
    `;
    const q = $('queue');
    if (data.queue.length === 0) {
      q.innerHTML = '<div class="empty">Queue is empty — vault is tidy.</div>';
    } else {
      q.innerHTML = data.queue.map(item => `
        <div class="item" data-id="${esc(item.id)}">
          <div class="item-head">
            <span class="badge ${esc(item.kind)}">${esc(item.kind)}</span>
            <span class="path">${esc(item.path)}${item.line ? `:${item.line}` : ''}</span>
          </div>
          <div class="reason">${esc(item.reason)}</div>
          <div class="proof">
            <div><strong>Proof:</strong> <code>${esc(item.proof.file)}</code>${item.proof.line ? ` line ${item.proof.line}` : ''}</div>
            ${item.proof.context ? `<div><strong>Context:</strong> <code>${esc(item.proof.context)}</code></div>` : ''}
            <div><strong>Action:</strong> ${esc(item.proof.suggestedAction)}</div>
          </div>
        </div>`).join('');
    }
    log(`Loaded ${data.queue.length} queue item(s)`, 'ok');
  } catch (err) {
    log(`Load failed: ${err instanceof Error ? err.message : err}`, 'err');
  }
}

async function dryRun() {
  try {
    const r = await api<{ applied: unknown[]; skipped: unknown[] }>('/api/dry-run');
    log(`Dry run: ${r.applied.length} change(s), ${r.skipped.length} skipped`, 'ok');
  } catch (err) { log(`Dry run failed: ${err instanceof Error ? err.message : err}`, 'err'); }
}

async function apply() {
  try {
    const r = await api<{ applied: unknown[]; skipped: unknown[]; backupDir: string | null }>('/api/apply', { method: 'POST' });
    log(`Applied ${r.applied.length} change(s), skipped ${r.skipped.length}${r.backupDir ? ` (backup: ${r.backupDir})` : ''}`, 'ok');
    await load();
  } catch (err) { log(`Apply failed: ${err instanceof Error ? err.message : err}`, 'err'); }
}

async function undo() {
  try {
    const r = await api<{ restored: string[]; backupDir: string | null }>('/api/undo', { method: 'POST' });
    log(r.backupDir ? `Undo: restored ${r.restored.length} file(s)` : 'Undo: nothing to undo', 'ok');
    await load();
  } catch (err) { log(`Undo failed: ${err instanceof Error ? err.message : err}`, 'err'); }
}

$('btn-refresh').addEventListener('click', load);
$('btn-dry-run').addEventListener('click', dryRun);
$('btn-apply').addEventListener('click', apply);
$('btn-undo').addEventListener('click', undo);
load();
