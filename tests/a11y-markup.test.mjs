// Static markup checks for the admin tabs and the display landmark (no browser needed).
// Run:  node --test tests/
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('every admin tab controls a tabpanel that is labelled by it', () => {
  const html = read('admin/index.html');
  const tabs = [...html.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map(m => m[0]);
  assert.equal(tabs.length, 8);
  for (const t of tabs) {
    const name = t.match(/data-tab="(\w+)"/)[1];
    assert.match(t, new RegExp(`id="tab-${name}"`));
    assert.match(t, new RegExp(`aria-controls="panel-${name}"`));
    assert.match(html, new RegExp(`data-panel="${name}"[^>]*id="panel-${name}" role="tabpanel" aria-labelledby="tab-${name}"`));
  }
  assert.doesNotMatch(html, /<nav[^>]*id="admin-tabs"/);   // a tablist is not a navigation landmark
});

test('tabs support arrow keys, Home and End', () => {
  const js = read('admin/js/tabs.js');
  for (const k of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) assert.ok(js.includes(k), k);
});

test('admin h4 sub-headings sit one level under the h2 cards (no skipped level)', () => {
  const js = read('admin/js/admin.js');
  assert.doesNotMatch(js, /<h4>/);
});

test('the display board is a <main> landmark', () => {
  assert.match(read('display/index.html'), /<main id="screen-root"/);
});

test('every admin tab button carries class "tab", so tabs.js can switch to it', () => {
  const html = read('admin/index.html');
  const buttons = html.match(/<button[^>]*role="tab"[^>]*>/g) || [];
  assert.ok(buttons.length >= 8, `found ${buttons.length} tab buttons`);
  for (const b of buttons) assert.match(b, /class="tab( active)?"/, b);
});
