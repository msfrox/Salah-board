// SBConfig.numberErrors: blanks and out-of-range numbers are errors, not silent 0s.
// deploy/serve.py mirrors this (tests/test_serve.py). Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sandbox = { console, Intl, Date, Promise, URLSearchParams, location: { search: '' }, fetch: async () => ({ ok: false }) };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'display/js/config.js'), 'utf8'), sandbox, { filename: 'config.js' });
const C = sandbox.SBConfig;
const cfg = (patch) => C.deepMerge(C.defaults(), patch || {});
const errs = (patch) => Array.from(C.numberErrors(cfg(patch)));

test('the defaults are within every limit', () => {
  assert.deepStrictEqual(errs(), []);
});

test('a blank (null) number is an error, never 0', () => {
  assert.match(errs({ iqamah: { fajr: { mode: 'offset', minutes: null } } })[0], /Fajr iqamah minutes: enter a number/);
  assert.match(errs({ screens: { azan: null } })[0], /Azan screen: enter a number/);
  assert.match(errs({ rotation: { seconds: null } })[0], /Rotation seconds: enter a number/);
  assert.match(errs({ screens: { salahDuration: { isha: NaN } } })[0], /Isha: enter a number/);
});

test('too large or too small is an error naming the limit', () => {
  assert.match(errs({ screens: { after: 100000 } })[0], /between 0 and 120/);
  assert.match(errs({ screens: { salahDuration: { asr: 600 } } })[0], /between 1 and 120/);
  assert.match(errs({ screens: { salahDuration: { asr: 0 } } })[0], /between 1 and 120/);
  assert.match(errs({ rotation: { seconds: 2100000 } })[0], /between 3 and 3600/);
  assert.match(errs({ iqamah: { asr: { mode: 'offset', minutes: 121 } } })[0], /between 0 and 120/);
  assert.match(errs({ night: { brightness: 101 } })[0], /between 0 and 100/);
});

test('the edge values are accepted', () => {
  assert.deepStrictEqual(errs({ iqamah: { asr: { mode: 'offset', minutes: 120 } }, screens: { azan: 0, after: 120 }, rotation: { seconds: 3600 } }), []);
});

test('a blank minutes field on a fixed-time prayer is ignored (not used)', () => {
  assert.deepStrictEqual(errs({ iqamah: { isha: { mode: 'fixed', time: '7:15 PM', minutes: null } } }), []);
});

test("Jumu'ah numbers only count while Jumu'ah is on", () => {
  assert.deepStrictEqual(errs({ jumuah: { enabled: false, khutbahMinutes: null } }), []);
  assert.match(errs({ jumuah: { enabled: true, khutbahMinutes: null } })[0], /Khutbah length: enter a number/);
});
