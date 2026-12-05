/* ============================================================
   Salah Board — transitions.js
   The "lively" screen transitions: one per screen change, picked by Shehan
   on 3 Dec 2026 (mock 3: review/transitions/screens.html, SB-14). Adapted
   from that mock: the mock animated two iframes, here the old board is the
   clone SBUi lays over the live one (`ctx.old`) and the new board is the
   live root (`ctx.root`).
   Quiet screens (prayer, night, Jumu'ah, khutbah) get a slow muted
   cross-fade through dark: opacity only. The rest animate the board's real
   elements with the Web Animations API (transform, opacity; blur only on a
   few text pieces). Used only when config.transitions.mode = "lively";
   "fade" and "off" are handled in ui.js. Any failure falls back to the fade.
   ============================================================ */
(function (global) {
  'use strict';

  const EO = 'cubic-bezier(.2,.8,.2,1)', EI = 'cubic-bezier(.6,0,.9,.5)',
        EIO = 'cubic-bezier(.65,0,.35,1)', BACK = 'cubic-bezier(.34,1.45,.5,1)';

  const $ = (d, s) => d.querySelector(s);
  const $$ = (d, s) => Array.prototype.slice.call(d.querySelectorAll(s));
  const mid = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const cs = el => getComputedStyle(el);

  // ── helpers (from the mock) ────────────────────────────────
  // c = { old, root, S (time scale), cx, cy, hidden[] }
  function an(c, el, kf, o) {
    return el && el.animate(kf, Object.assign({ fill: 'both', easing: EO }, o,
      { duration: o.duration * c.S, delay: (o.delay || 0) * c.S }));
  }
  // The pieces of a screen. A block with display:contents has no box, so its children are used instead.
  function pieces(doc, withClock) {
    const out = [];
    const add = el => {
      const d = cs(el).display;
      if (d === 'none') return;
      if (d === 'contents' || el.classList.contains('hero-row')) Array.prototype.forEach.call(el.children, add);
      else out.push(el);
    };
    $$(doc, '.screen > *').forEach(add);
    if (withClock) $$(doc, '.corner-clock').forEach(add);
    return out;
  }
  function mock(host, css) {
    const e = document.createElement('div');
    e.className = 'mock-el';
    Object.assign(e.style, css);
    host.appendChild(e);
    return e;
  }
  // A copy of a text element that can move on its own; the original is hidden.
  function cloneOf(c, host, el, text) {
    const r = el.getBoundingClientRect(), s = cs(el);
    const e = mock(host, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px',
      display: 'flex', alignItems: 'center', justifyContent: 'center', margin: 0, zIndex: 50, whiteSpace: 'nowrap', pointerEvents: 'none',
      fontFamily: s.fontFamily, fontSize: s.fontSize, fontWeight: s.fontWeight, fontStyle: s.fontStyle, letterSpacing: s.letterSpacing,
      color: s.color, textShadow: s.textShadow, fontVariantNumeric: s.fontVariantNumeric, textTransform: s.textTransform, lineHeight: s.lineHeight });
    e.textContent = text != null ? text : el.textContent;
    el.style.visibility = 'hidden';
    return e;
  }
  function splitChars(el) {
    el.innerHTML = Array.from(el.textContent).map(ch =>
      '<span style="display:inline-block">' + (ch === ' ' ? '&nbsp;' : ch) + '</span>').join('');
    return Array.prototype.slice.call(el.children);
  }
  // The old screen's backdrop (rosette + glow) fades out while the new one fades in.
  function backdrop(c, ms, delay) {
    ['::before', '::after'].forEach(pe => {
      const o = { duration: ms * c.S, delay: (delay || 0) * c.S, fill: 'both', easing: 'ease-in-out', pseudoElement: pe };
      c.old.animate([{ opacity: 0 }], o);                                   // one keyframe = the END state: fades out to 0
      c.root.animate([{ opacity: 0 }], Object.assign({ direction: 'reverse' }, o)); // reversed: fades in from 0
    });
  }
  // Moves a piece away from / toward the middle of the screen.
  function radial(c, el, i, k, rotBase) {
    const m = mid(el.getBoundingClientRect()), dx = m.x - c.cx || (i % 2 ? 1 : -1) * 80, dy = m.y - c.cy || -80,
          n = Math.hypot(dx, dy) || 1, f = k / n;
    return { dx: dx * f, dy: dy * f, rot: (i % 2 ? 1 : -1) * (rotBase + i * 3) };
  }
  // Muted: a slow cross-fade through dark, nothing moves. Opacity only.
  function quietFade(c) {
    an(c, c.old, [{ opacity: 1 }, { opacity: 0 }], { duration: 1500, easing: 'ease-in-out' });
    an(c, c.root, [{ opacity: 0 }, { opacity: 1 }], { duration: 1500, delay: c.dim ? 900 : 500, easing: 'ease-in-out' });
  }
  // Pieces of the old screen fly out from the middle.
  function flyOut(c, k, rot) {
    pieces(c.old).forEach((el, i) => {
      const r = radial(c, el, i, 1100, rot || 6);
      an(c, el, [{ transform: 'none', opacity: 1 },
        { transform: 'translate(' + (r.dx / 1.4) + 'px,' + (r.dy / 1.4 - 60) + 'px) rotate(' + r.rot + 'deg) scale(.8)', opacity: 0 }],
        { duration: 650, delay: i * 50, easing: EI });
    });
  }
  // The new board builds itself (timetable cells pop up one by one).
  function buildIn(c, from, t0) {
    let k = 0;
    pieces(c.root).forEach((el, i) => {
      if (el.classList.contains('card--timetable')) {
        an(c, el, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: t0 + 800 });
        $$(el, '.tt-cell').forEach((cell, j) => an(c, cell, [{ transform: 'translateY(70px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }],
          { duration: 500, delay: t0 + 950 + j * 90, easing: BACK }));
      } else {
        const r = radial(c, el, i, 1300, 7);
        an(c, el, [{ transform: 'translate(' + (-r.dx / 1.5) + 'px,' + (-r.dy / 1.5) + 'px) rotate(' + (-r.rot) + 'deg) scale(.8)', opacity: 0 },
          { transform: 'none', opacity: 1 }], { duration: 900, delay: t0 + (k++) * 120, easing: BACK });
      }
    });
  }

  // ── the transitions: key = "FROM>TO"; "*>TO" = any screen to TO ──
  // total = ms the animation needs at normal speed. quiet ones are muted.
  const TR = {
    // The azan time becomes the Azan screen.
    'NORMAL>AZAN': { total: 3100, run(c) {
      const fd = c.old, td = c.root;
      const t = $(fd, '.np-time-col:first-child .np-time'), lab = $(fd, '.np-time-col:first-child .np-time-label');
      const ct = cloneOf(c, fd, t), cl = cloneOf(c, fd, lab);
      flyOut(c);
      const m = mid(t.getBoundingClientRect()), ml = mid(lab.getBoundingClientRect());
      an(c, ct, [{ transform: 'none' }, { transform: 'translate(' + (c.cx - m.x) + 'px,' + (c.cy - m.y + 20) + 'px) scale(1.7)' }], { duration: 800, delay: 450, easing: EIO });
      an(c, cl, [{ transform: 'none' }, { transform: 'translate(' + (c.cx - ml.x) + 'px,' + (c.cy - ml.y - 95) + 'px) scale(1.5)' }], { duration: 800, delay: 450, easing: EIO });
      an(c, ct, [{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(16px)' }], { duration: 600, delay: 1650, easing: 'ease-in' });
      an(c, cl, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 1550 });
      const b = $(td, '.azan-banner'), bm = mid(b.getBoundingClientRect());
      an(c, b, [{ transform: 'translate(' + (c.cx - bm.x) + 'px,' + (c.cy + 20 - bm.y) + 'px) scale(.5)', opacity: 0, filter: 'blur(16px)' },
        { transform: 'none', opacity: 1, filter: 'blur(0)' }], { duration: 850, delay: 1650 });
      [['.azan-reminder', 2250], ['.azan-dua', 2450]].forEach(a => an(c, $(td, a[0]),
        [{ transform: 'translateY(-60px) scaleY(.3)', opacity: 0, transformOrigin: '50% 0' }, { transform: 'none', opacity: 1, transformOrigin: '50% 0' }],
        { duration: 650, delay: a[1], easing: BACK }));
      an(c, $(td, '.phones-silent-icon'), [{ transform: 'scale(0) rotate(-180deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 600, delay: 2650, easing: BACK });
      an(c, $(td, '.corner-clock'), [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 2300 });
      backdrop(c, 1400, 1200);
    } },

    // The countdown takes the stage.
    'AZAN>BETWEEN': { total: 2500, run(c) {
      const fd = c.old, td = c.root;
      an(c, $(fd, '.azan-banner'), [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-300px) scale(.45)', opacity: 0 }], { duration: 650, easing: EI });
      an(c, $(fd, '.azan-reminder'), [{ transform: 'none', opacity: 1 }, { transform: 'translateX(-800px) rotate(-4deg)', opacity: 0 }], { duration: 650, delay: 80, easing: EI });
      an(c, $(fd, '.azan-dua'), [{ transform: 'none', opacity: 1 }, { transform: 'translateY(450px) rotate(3deg)', opacity: 0 }], { duration: 650, delay: 160, easing: EI });
      an(c, $(fd, '.phones-silent-icon'), [{ transform: 'none', opacity: 1 }, { transform: 'scale(0) rotate(200deg)', opacity: 0 }], { duration: 500, delay: 240, easing: EI });
      an(c, $(td, '.icd-label'), [{ transform: 'translateY(-220px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, delay: 700, easing: BACK });
      splitChars($(td, '.icd-countdown')).forEach((s, i) => an(c, s,
        [{ transform: 'translateY(90%)', opacity: 0, filter: 'blur(8px)' }, { transform: 'none', opacity: 1, filter: 'blur(0)' }], { duration: 650, delay: 950 + i * 100, easing: BACK }));
      [['.between-reminder', 1500], ['.dua-card', 1650], ['.sunnah-reminder', 1800]].forEach(a => an(c, $(td, a[0]),
        [{ transform: 'translateY(160px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 650, delay: a[1] }));
      backdrop(c, 1200, 500);
    } },

    // Zero strikes: the countdown implodes, a ring of light, the iqamah title slams in.
    'BETWEEN>IQAMAH': { total: 2700, run(c) {
      const fd = c.old, td = c.root;
      const cd = $(fd, '.icd-countdown'), col = cs(cd).color, m = mid(cd.getBoundingClientRect());
      an(c, cd, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.2)', opacity: 1, offset: .35 }, { transform: 'scale(0)', opacity: 0 }], { duration: 800, easing: EIO });
      an(c, $(fd, '.icd-label'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-40px)' }], { duration: 500 });
      [['.between-reminder', 0], ['.dua-card', 80], ['.sunnah-reminder', 160]].forEach(a => an(c, $(fd, a[0]),
        [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(60px)' }], { duration: 550, delay: a[1], easing: EI }));
      const ring = mock(fd, { position: 'fixed', left: (m.x - 60) + 'px', top: (m.y - 60) + 'px', width: '120px', height: '120px', borderRadius: '50%',
        border: '6px solid ' + col, boxShadow: '0 0 50px ' + col, zIndex: 60, pointerEvents: 'none' });
      an(c, ring, [{ transform: 'scale(.1)', opacity: .95 }, { transform: 'scale(16)', opacity: 0 }], { duration: 1200, delay: 650, easing: 'cubic-bezier(.1,.7,.3,1)' });
      an(c, $(td, '.iqamah-title'), [{ transform: 'scale(2.6)', opacity: 0, filter: 'blur(16px)' }, { transform: 'none', opacity: 1, filter: 'blur(0)' }], { duration: 800, delay: 850 });
      $$(td, '.iqamah-lines li').forEach((li, i) => an(c, li, [{ transform: 'translateX(-160px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 600, delay: 1450 + i * 230 }));
      backdrop(c, 1300, 600);
    } },

    // The dua unfolds.
    'SALAH>AFTER': { total: 2300, run(c) {
      const fd = c.old, td = c.root;
      an(c, $(fd, '.salah-clock'), [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-260px) scale(.6)', opacity: 0 }], { duration: 800, easing: EIO });
      an(c, $(fd, '.salah-line'), [{ transform: 'none', opacity: 1 }, { transform: 'translateY(120px)', opacity: 0 }], { duration: 700, delay: 80, easing: EIO });
      const card = $(td, '.dua-card');
      an(c, card, [{ transform: 'perspective(1400px) rotateX(-88deg)', transformOrigin: '50% 0', opacity: 0 }, { transform: 'perspective(1400px) rotateX(0)', transformOrigin: '50% 0', opacity: 1 }],
        { duration: 1100, delay: 550, easing: EO });
      $$(card, 'p').forEach((p, i) => an(c, p, [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 1250 + i * 200 }));
      an(c, $(td, '.corner-clock'), [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 1100 });
      backdrop(c, 1300, 300);
    } },

    // The board assembles.
    'AFTER>NORMAL': { total: 3000, run(c) {
      an(c, $(c.old, '.dua-card'), [{ transform: 'none', opacity: 1 }, { transform: 'translateY(140px) scale(.65)', opacity: 0 }], { duration: 650, easing: EI });
      buildIn(c, c.old, 500 - 0);
      backdrop(c, 1400, 300);
    } },

    // The clock wakes up.
    'NIGHT>NORMAL': { total: 3100, run(c) {
      const fd = c.old, td = c.root;
      const nc = $(fd, '.night-clock'), target = $(td, '.clock-big'), r0 = nc.getBoundingClientRect(), r1 = target.getBoundingClientRect();
      const ct = cloneOf(c, fd, nc), m0 = mid(r0), m1 = mid(r1), sc = Math.max(.3, r1.width / r0.width);
      an(c, ct, [{ transform: 'none', color: cs(nc).color, filter: 'brightness(1)' },
        { transform: 'translate(' + (m1.x - m0.x) + 'px,' + (m1.y - m0.y) + 'px) scale(' + sc + ')', color: cs(target).color, filter: 'brightness(1.4)' }], { duration: 1200, delay: 200, easing: EIO });
      an(c, ct, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, delay: 1350 });
      an(c, $(fd, '.night-next-fajr'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(60px)' }], { duration: 600 });
      an(c, target, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 1350 });
      let k = 0;
      pieces(td).forEach(el => {
        if (el.contains(target) || el === target) return;
        const m = mid(el.getBoundingClientRect()), dx = m.x - m1.x, dy = m.y - m1.y;
        if (el.classList.contains('card--timetable')) {
          an(c, el, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 1500 });
          $$(el, '.tt-cell').forEach((cell, j) => an(c, cell, [{ transform: 'translateY(60px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }],
            { duration: 500, delay: 1650 + j * 90, easing: BACK }));
        } else {
          an(c, el, [{ transform: 'translate(' + (-dx * .85) + 'px,' + (-dy * .85) + 'px) scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }],
            { duration: 950, delay: 1250 + (k++) * 90, easing: EO });
        }
      });
      const hc = target.closest('.hero-clock');
      if (hc) an(c, hc, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 1300 });
      backdrop(c, 1600, 600);
    } },

    // Sunrise: Luha opens.
    'LUHA_WAIT>LUHA_OPEN': { total: 2600, run(c) {
      const fd = c.old, td = c.root;
      an(c, $(fd, '.countdown-label'), [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-180px)', opacity: 0, filter: 'blur(8px)' }], { duration: 800, easing: EI });
      an(c, $(fd, '.countdown'), [{ transform: 'none', opacity: 1, filter: 'brightness(1)' }, { transform: 'translateY(-120px) scale(1.25)', opacity: 0, filter: 'brightness(2.2) blur(10px)' }],
        { duration: 900, delay: 100, easing: EI });
      const sun = mock(td, { position: 'fixed', left: '50%', bottom: '-420px', width: '1100px', height: '1100px', marginLeft: '-550px', borderRadius: '50%', zIndex: 0, pointerEvents: 'none',
        background: 'radial-gradient(circle,rgba(255,214,120,.85) 0%,rgba(255,170,60,.45) 35%,rgba(255,150,40,0) 68%)' });
      an(c, sun, [{ transform: 'translateY(420px) scale(.35)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: .75, offset: .6 }, { transform: 'translateY(-40px) scale(1.15)', opacity: .35 }],
        { duration: 1900, delay: 600, easing: EO });
      an(c, $(td, '.luha-open-card'), [{ transform: 'translateY(320px) scale(.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 1000, delay: 850, easing: BACK });
      an(c, $(td, '.corner-clock'), [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 1200 });
      backdrop(c, 1200, 500);
    } },

    // Any other change: the old pieces fly out, the new board assembles.
    '*': { total: 2800, run(c) {
      flyOut(c);
      buildIn(c, c.old, 450);
      backdrop(c, 1300, 300);
    } }
  };
  // Quiet destinations: the slow muted cross-fade. Into the prayer and into the night the dip is deeper.
  const QUIET = { SALAH: true, NIGHT: true, JUMUAH: false, KHUTBAH: false }; // value = dim

  function pick(from, to) {
    const key = from + '>' + to;
    if (QUIET.hasOwnProperty(to)) return { total: 2400, quiet: true, dim: QUIET[to] };
    return TR[key] || (to === 'NORMAL' && from !== 'AFTER' && from !== 'NIGHT' ? TR['*'] : null)
      || TR['*'];
  }

  function hook(ctx) {
    const t = pick(ctx.from, ctx.to);
    if (!t) return false;
    const old = ctx.old, root = ctx.root;
    const c = { old: old, root: root, S: 1, cx: innerWidth / 2, cy: innerHeight / 2, dim: !!t.dim };
    const cleanup = () => {
      [old, root].forEach(el => el.getAnimations({ subtree: true }).forEach(a => a.cancel()));
      $$(root, '.mock-el').forEach(e => e.remove());
    };
    // Lively: the old board's own backdrop is transparent so the new board's shows through as the old one goes.
    if (!t.quiet) old.classList.add('sb-tr-clear');
    else c.S = Math.max(.4, ctx.ms / 1500);
    try {
      (t.quiet ? quietFade : t.run)(c);
      // the small corner clock: fade it out if the next screen has none, in if only the next one has it
      const fc = $(old, '.corner-clock'), tc = $(root, '.corner-clock');
      if (!t.quiet && fc && !tc && !fc.getAnimations().length) an(c, fc, [{ opacity: 1 }, { opacity: 0 }], { duration: 500 });
      if (!t.quiet && tc && !fc && !tc.getAnimations().length) an(c, tc, [{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: t.total * .5 });
    } catch (e) {
      cleanup();
      old.classList.remove('sb-tr-clear');
      return false;
    }
    setTimeout(() => { cleanup(); ctx.done(); }, t.total * c.S + 150);
    return true;
  }

  if (global.SBUi) global.SBUi.hooks.transitionHook = hook;
  global.SBTransitions = { hook, pick };
})(window);
