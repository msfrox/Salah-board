// "Salah in progress" is deliberately dim, but it must stay readable from across
// the hall: about 3:1 on its black screen in every theme (decided 12 Dec 2026),
// and still well below the normal screen's text. Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THEMES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'display', 'themes');

const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
const ratio = (hex, bg = '#000000') => { const [a, b] = [lum(hex), lum(bg)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); };

// The colour the cascade ends on: the last top-level `.salah-xxx { ... color: #rrggbb ... }` rule.
function salahColour(css, cls) {
  const re = new RegExp('^\\.' + cls + '\\s*\\{[^}]*?[^-]color:\\s*(#[0-9a-fA-F]{6})', 'gm');
  let last = null, m;
  while ((m = re.exec(css))) last = m[1];
  return last;
}

for (const theme of ['default', 'classic', 'led', 'mono']) {
  const css = fs.readFileSync(path.join(THEMES, theme, 'theme.css'), 'utf8');
  for (const cls of ['salah-clock', 'salah-line']) {
    test(`${theme}: .${cls} is about 3:1 on black, and still dim`, () => {
      const c = salahColour(css, cls);
      assert.ok(c, 'colour found');
      const r = ratio(c);
      assert.ok(r >= 3.0, `${c} is ${r.toFixed(2)}:1`);
      assert.ok(r <= 4.2, `${c} is ${r.toFixed(2)}:1, no longer clearly dimmer than the normal screen`);
    });
  }
}
