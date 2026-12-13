// getStoredAsync: a failed /api/config fetch keeps the last good server config
// instead of falling back to defaults / localStorage (the board must not change
// when the server blips). Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function load(fetchImpl, local) {
  const store = local ? { 'sb_config': JSON.stringify(local) } : {};
  const sandbox = {
    console, Intl, Date, Promise, URLSearchParams,
    location: { search: '' },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } },
    fetch: fetchImpl,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'display/js/config.js'), 'utf8'), sandbox, { filename: 'config.js' });
  return sandbox.SBConfig;
}

test('a failed fetch after a good one returns the last good config', async () => {
  let mode = 'ok';
  const cfg = { setupDone: true, masjid: { name: 'Test Masjid' }, zone: '01' };
  const C = load(async () => {
    if (mode === 'down') throw new TypeError('Failed to fetch');
    if (mode === '500') return { ok: false, status: 500, json: async () => ({}) };
    return { ok: true, json: async () => cfg };
  });
  const first = await C.getStoredAsync();
  assert.strictEqual(first.masjid.name, 'Test Masjid');
  mode = 'down';
  assert.strictEqual(JSON.stringify(await C.getStoredAsync()), JSON.stringify(first));
  mode = '500';
  assert.strictEqual(JSON.stringify(await C.getStoredAsync()), JSON.stringify(first));
  assert.strictEqual(C.needsSetup(await C.getStoredAsync()), false);
});

test('with no earlier good fetch, a failed fetch still falls back to localStorage', async () => {
  const C = load(async () => { throw new TypeError('Failed to fetch'); }, { masjid: { name: 'Local' } });
  const got = await C.getStoredAsync();
  assert.strictEqual(got.masjid.name, 'Local');
});
