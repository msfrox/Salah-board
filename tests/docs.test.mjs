// Every key in config.js defaults() must appear in docs/CONFIG-SCHEMA.md (CLAUDE.md rule 4).
// Run:  node --test tests/
process.env.TZ = 'Asia/Colombo';
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('every default config key is documented in docs/CONFIG-SCHEMA.md', () => {
  const sb = { console, Intl, Date, Promise, URLSearchParams, location: { search: '' } };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'display/js/config.js'), 'utf8'), sb);
  const doc = fs.readFileSync(path.join(ROOT, 'docs/CONFIG-SCHEMA.md'), 'utf8');
  const walk = (o, p = []) => Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' && !Array.isArray(v) ? walk(v, [...p, k]) : [[...p, k]]);
  const missing = walk(sb.SBConfig.defaults())
    .filter(p => !new RegExp('["\\s]' + p[p.length - 1] + '"?\\s*:').test(doc))
    .map(p => p.join('.'));
  assert.deepEqual(missing, []);
});

test('the schema example shows the code default theme', () => {
  const doc = fs.readFileSync(path.join(ROOT, 'docs/CONFIG-SCHEMA.md'), 'utf8');
  assert.match(doc, /"theme": "default"/);
});
