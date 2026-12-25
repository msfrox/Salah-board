/* ============================================================
   Salah Board — engine.js
   DOM-agnostic engine, built on the vendored pt-core.js (global `PT`,
   copied unmodified from pray.sakina.lk by tools/sync-data.py --engine;
   see decisions/0002). PT supplies time parsing, month-data loading,
   row lookup, prayer keys, Hijri month names. This file adds only
   Salah-board's own logic: iqamah rules, the Jumu'ah plan, Ramadan
   overrides, Luha, and the state segments (docs/SPEC.md), plus the
   display-clock formatters and a Hijri formatter that takes a fake
   clock, Maghrib flip and language-pack month names.
   Load order: js/pt-core.js, then this file. No other dependencies.
   ============================================================ */
(function (global) {
  'use strict';

  if (!global.PT) throw new Error('engine.js needs js/pt-core.js loaded first');
  const PT = global.PT;
  const DATA_BASE = './data';
  PT.configure({ dataBase: DATA_BASE });   // the display's own bundled copy of the data
  const { MON_SHORT, PRAYERS, SALAH, HIJ_MON: HIJRI_MONTHS } = PT;

  const LUHA_OPEN_MINUTES = 2; // brief "Luha time has begun" card — not in config, spec calls it "brief"

  const pad2 = PT.pad;
  const padZone = PT.pad;

  // ── Time parsing / formatting ───────────────────────────
  // "h:mm AM" onto the calendar date of `base` — PT's parser.
  const parseTime = PT.parseTime;

  function addMinutes(date, mins) {
    const d = new Date(date);
    // A stored value that is not a number ("abc") counts as 0 rather than turning the date into Invalid Date.
    const n = Number(mins);
    d.setMinutes(d.getMinutes() + (Number.isFinite(n) ? n : 0));
    return d;
  }

  function addDays(date, n) {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function roundUpTo(date, roundMins) {
    if (!roundMins) return date;
    const d = new Date(date);
    d.setSeconds(0, 0);
    const mins = d.getHours() * 60 + d.getMinutes();
    const rem = mins % roundMins;
    if (rem !== 0) d.setMinutes(d.getMinutes() + (roundMins - rem));
    return d;
  }

  // No AM/PM suffix in either mode — on a masjid board the time of day is
  // always obvious from context, so the toggle only decides hour numbering.
  function formatTime(date, config) {
    if (!date) return '--:--';
    const fmt = (config && config.clock && config.clock.format) === '24h' ? '24h' : '12h';
    const m = pad2(date.getMinutes());
    let h = date.getHours();
    if (fmt === '24h') return `${pad2(h)}:${m}`;
    h = h % 12; if (h === 0) h = 12;
    return `${h}:${m}`;
  }

  function formatClock(date, config) {
    const fmt = (config && config.clock && config.clock.format) === '24h' ? '24h' : '12h';
    const showSec = !config || !config.clock || config.clock.showSeconds !== false;
    const m = pad2(date.getMinutes());
    const s = pad2(date.getSeconds());
    if (fmt === '24h') {
      const hh = pad2(date.getHours());
      return showSec ? `${hh}:${m}:${s}` : `${hh}:${m}`;
    }
    let h = date.getHours();
    h = h % 12; if (h === 0) h = 12;
    return showSec ? `${h}:${m}:${s}` : `${h}:${m}`;
  }

  // Remaining time rounds UP to the whole second. The clock shows the current
  // whole second (rounded down), so rounding the countdown down as well left
  // them one second apart: clock 4:06:01 + countdown 1:44:58 = 5:50:59, not
  // the 5:51:00 azan. Rounding up keeps clock + countdown == target exactly,
  // and the countdown reads 00:01 (never a stale 00:00) in its last second.
  function fmtCountdown(ms) {
    if (ms < 0) ms = 0;
    ms = Math.ceil(ms / 1000) * 1000;
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
  }

  // ── Zone data loading (cached, month-boundary aware) ────
  const loadMonth = PT.loadMonth;   // cached, month files from DATA_BASE
  const rowForDate = PT.rowForDate;

  async function loadRowForDate(zone, dateObj) {
    const monthNum = dateObj.getMonth() + 1;
    const data = await loadMonth(zone, monthNum);
    return rowForDate(data, dateObj);
  }

  // ── Iqamah computation ───────────────────────────────────
  function resolveIqamahRule(prayerKey, config) {
    if (config.ramadan && config.ramadan.enabled &&
        config.ramadan.iqamahOverrides && config.ramadan.iqamahOverrides[prayerKey]) {
      return config.ramadan.iqamahOverrides[prayerKey];
    }
    return config.iqamah[prayerKey];
  }

  function computeIqamah(azanDate, rule) {
    if (!rule) return addMinutes(azanDate, 10);
    let iq;
    if (rule.mode === 'fixed') {
      iq = parseTime(rule.time, azanDate);
    } else {
      iq = addMinutes(azanDate, rule.minutes || 0);
      if (rule.round) iq = roundUpTo(iq, rule.round);
    }
    // Sanity per SPEC.md: computed iqamah must be after azan.
    if (!iq || iq <= azanDate) iq = addMinutes(azanDate, 10);
    return iq;
  }

  // computeIqamah plus the rule jumuahPlan already applies: the iqamah must come
  // after the azan screen ends, else the IQAMAH countdown screens overlap the
  // azan screen and vanish. A fixed time that falls inside the azan screen
  // (e.g. a fixed 7:15 PM Isha on a day azan is 7:13) moves to azan screen end
  // plus the same 10 minutes the other sanity rules use.
  function iqamahAfterAzanScreen(azanDate, rule, config) {
    const iq = computeIqamah(azanDate, rule);
    if (!azanDate) return iq;
    const azanEnd = addMinutes(azanDate, config.screens.azan);
    return iq <= azanEnd ? addMinutes(azanEnd, 10) : iq;
  }

  // Admin warning: a FIXED iqamah time that is not after the end of the azan
  // screen on some days of the year (the board then moves it, see above).
  // `months` is { 1: monthData, ... 12: monthData } as loadMonth returns.
  // Returns one entry per affected prayer; empty when nothing overlaps.
  function minutesOfStr(str) {
    const m = /^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i.exec(String(str || ''));
    if (!m) return null;
    let h = +m[1] % 12;
    if (m[3].toUpperCase() === 'PM') h += 12;
    return h * 60 + +m[2];
  }
  function fmtMinutes(min) {
    const h24 = Math.floor(min / 60) % 24, m = min % 60;
    return `${h24 % 12 === 0 ? 12 : h24 % 12}:${pad2(m)} ${h24 < 12 ? 'AM' : 'PM'}`;
  }
  function fixedIqamahWarnings(config, months) {
    const out = [];
    const azanMin = Number(config.screens && config.screens.azan) || 0;
    ['fajr', 'luhr', 'asr', 'magrib', 'isha'].forEach(prayer => {
      const rule = resolveIqamahRule(prayer, config);
      if (!rule || rule.mode !== 'fixed') return;
      const fixed = minutesOfStr(rule.time);
      if (fixed == null) return;
      let days = 0, total = 0, latest = -1;
      Object.keys(months || {}).forEach(k => {
        const data = months[k];
        ((data && data.days) || []).forEach(row => {
          const a = minutesOfStr(row[prayer]);
          if (a == null) return;
          total++;
          if (a > latest) latest = a;
          if (fixed <= a + azanMin) days++;
        });
      });
      if (days === 0) return;
      out.push({
        prayer, days, total,
        fixed: fmtMinutes(fixed),
        latestAzan: fmtMinutes(latest),
        safeFrom: fmtMinutes(latest + azanMin + 1),   // never inside the azan screen, any day
      });
    });
    return out;
  }
  async function loadYearMonths(zone) {
    const months = {};
    for (let m = 1; m <= 12; m++) {
      try { months[m] = await loadMonth(zone, m); } catch (e) { /* missing month: skip */ }
    }
    return months;
  }

  // ── Day-plan segment building ───────────────────────────
  function buildCycle(prayerKey, azanDate, iqamahDate, config, salahDurationMin, extraMeta) {
    const azanEnd = addMinutes(azanDate, config.screens.azan);
    const iqamahWarnEnd = addMinutes(iqamahDate, config.screens.iqamahWarning);
    const salahEnd = addMinutes(iqamahWarnEnd, salahDurationMin);
    const afterEnd = addMinutes(salahEnd, config.screens.after);
    const meta = Object.assign({ iqamahTime: iqamahDate }, extraMeta || {});
    return [
      { state: 'AZAN', start: azanDate, end: azanEnd, prayer: prayerKey, meta },
      { state: 'BETWEEN', start: azanEnd, end: iqamahDate, prayer: prayerKey, meta },
      { state: 'IQAMAH', start: iqamahDate, end: iqamahWarnEnd, prayer: prayerKey, meta },
      { state: 'SALAH', start: iqamahWarnEnd, end: salahEnd, prayer: prayerKey, meta },
      { state: 'AFTER', start: salahEnd, end: afterEnd, prayer: prayerKey, meta },
    ].filter(s => s.end > s.start);
  }

  // Jumu'ah timings for one Friday. Azan is Zuhr's own azan time that day
  // (no separate Jumu'ah azan clock). The masjid fixes the IQAMAH (it must
  // fit office lunch hours, so it doesn't move through the year) and a bayan
  // time (`bayan`, null = no bayan); the khutbah lasts khutbahMinutes and
  // ends at the iqamah. Order: azan → azan screen → sunnah reminder → bayan
  // → khutbah → iqamah.
  // The azan moves through the year (by about half an hour), so the bayan
  // starts at its set time OR once the azan screen and at least
  // sunnahMinutes of sunnah time have passed — whichever is later. That's
  // what masjids do in the late-azan months (the bayan starts later, the
  // iqamah stays). It never starts after the khutbah. No bayan → the sunnah
  // reminder runs until the khutbah. Sanity: iqamah must be after the azan
  // screen (else azan + 10 min, the regular-iqamah rule) and the khutbah
  // can't start before the azan screen ends.
  function jumuahPlan(dateObj, row, config) {
    const azan = row ? parseTime(row.luhr, dateObj) : null;
    if (!azan) return null;
    const j = config.jumuah || {};
    const azanEnd = addMinutes(azan, config.screens.azan);
    // Iqamah: a fixed set time (default), or N minutes after that Friday's
    // azan for masjids that move it with the azan (iqamahMode 'afterAzan').
    let iqamah;
    if (j.iqamahMode === 'afterAzan') {
      iqamah = addMinutes(azan, Math.max(0, Number(j.iqamahAfterAzan) || 0));
      if (iqamah <= azanEnd) iqamah = addMinutes(azanEnd, 10);  // same sanity rule as computeIqamah
    } else {
      iqamah = computeIqamah(azanEnd, { mode: 'fixed', time: j.iqamah });
    }
    const len = Number(j.khutbahMinutes) > 0 ? Number(j.khutbahMinutes) : 7;
    let khutbah = addMinutes(iqamah, -len);
    if (khutbah < azanEnd) khutbah = azanEnd;
    let bayan = j.bayan ? parseTime(j.bayan, dateObj) : null;
    if (bayan) {
      const earliest = addMinutes(azanEnd, Math.max(0, Number(j.sunnahMinutes) || 0));
      if (bayan < earliest) bayan = earliest;             // late-azan Fridays: bayan starts later
      if (bayan > khutbah) bayan = khutbah;               // never after the khutbah
    }
    const sunnahEnd = bayan || khutbah;                  // sunnah reminder runs until here
    return { azan, azanEnd, bayan, sunnahEnd, khutbah, iqamah };
  }

  function buildJumuahCycle(dateObj, row, config) {
    const plan = jumuahPlan(dateObj, row, config);
    if (!plan) return [];
    const { azan, azanEnd, bayan, sunnahEnd, khutbah, iqamah } = plan;
    const iqamahWarnEnd = addMinutes(iqamah, config.screens.iqamahWarning);
    const salahEnd = addMinutes(iqamahWarnEnd, config.jumuah.salahDuration);
    const afterEnd = addMinutes(salahEnd, config.screens.after);
    const jm = { jumuah: true, iqamahTime: iqamah, bayanStart: bayan, khutbah, bayan: !!bayan };
    const phase = p => Object.assign({ phase: p }, jm);
    const segs = [
      { state: 'AZAN', start: azan, end: azanEnd, prayer: 'luhr', meta: jm },
      { state: 'JUMUAH', start: azanEnd, end: sunnahEnd, prayer: 'luhr', meta: phase('sunnah') },
    ];
    if (bayan) segs.push({ state: 'JUMUAH', start: bayan, end: khutbah, prayer: 'luhr', meta: phase('bayan') });
    segs.push(
      { state: 'KHUTBAH', start: khutbah, end: iqamah, prayer: 'luhr', meta: jm },
      { state: 'IQAMAH', start: iqamah, end: iqamahWarnEnd, prayer: 'luhr', meta: jm },
      { state: 'SALAH', start: iqamahWarnEnd, end: salahEnd, prayer: 'luhr', meta: jm },
      { state: 'AFTER', start: salahEnd, end: afterEnd, prayer: 'luhr', meta: jm },
    );
    return segs.filter(s => s.end > s.start);
  }

  function buildDayPlan(dateObj, row, config) {
    if (!row) return [];
    const isFriday = dateObj.getDay() === 5;
    const segs = [];
    const at = str => parseTime(str, dateObj);

    // Fajr
    const fajrAzan = at(row.fajr);
    const fajrIqamah = iqamahAfterAzanScreen(fajrAzan, resolveIqamahRule('fajr', config), config);
    const fajrSegs = buildCycle('fajr', fajrAzan, fajrIqamah, config, config.screens.salahDuration.fajr);
    segs.push(...fajrSegs);

    // Luha. (No sunrise countdown: from the end of Fajr's AFTER screen until
    // sunrise the board stays on NORMAL — sunrise is already in the timetable.)
    const sunrise = at(row.sunrise);
    if (config.luha.enabled && sunrise) {
      const luhaOpenStart = addMinutes(sunrise, config.luha.waitAfterSunrise);
      if (luhaOpenStart > sunrise) {
        segs.push({ state: 'LUHA_WAIT', start: sunrise, end: luhaOpenStart, prayer: null, meta: { luhaOpenStart } });
      }
      const luhaOpenEnd = addMinutes(luhaOpenStart, LUHA_OPEN_MINUTES);
      segs.push({ state: 'LUHA_OPEN', start: luhaOpenStart, end: luhaOpenEnd, prayer: null, meta: {} });
    }

    // Luhr / Jumu'ah
    if (isFriday && config.jumuah.enabled) {
      segs.push(...buildJumuahCycle(dateObj, row, config));
    } else {
      const luhrAzan = at(row.luhr);
      const luhrIqamah = iqamahAfterAzanScreen(luhrAzan, resolveIqamahRule('luhr', config), config);
      segs.push(...buildCycle('luhr', luhrAzan, luhrIqamah, config, config.screens.salahDuration.luhr));
    }

    // Asr
    const asrAzan = at(row.asr);
    const asrIqamah = iqamahAfterAzanScreen(asrAzan, resolveIqamahRule('asr', config), config);
    segs.push(...buildCycle('asr', asrAzan, asrIqamah, config, config.screens.salahDuration.asr));

    // Magrib
    const magribAzan = at(row.magrib);
    const magribIqamah = iqamahAfterAzanScreen(magribAzan, resolveIqamahRule('magrib', config), config);
    segs.push(...buildCycle('magrib', magribAzan, magribIqamah, config, config.screens.salahDuration.magrib));

    // Isha
    const ishaAzan = at(row.isha);
    const ishaIqamah = iqamahAfterAzanScreen(ishaAzan, resolveIqamahRule('isha', config), config);
    segs.push(...buildCycle('isha', ishaAzan, ishaIqamah, config, config.screens.salahDuration.isha));

    return segs.sort((a, b) => a.start - b.start);
  }

  function nightSegment(prevPlan, nextPlan, config) {
    const prevIshaAfter = prevPlan.find(s => s.prayer === 'isha' && s.state === 'AFTER');
    const nextFajrAzan = nextPlan.find(s => s.prayer === 'fajr' && s.state === 'AZAN');
    if (!prevIshaAfter || !nextFajrAzan) return null;
    const start = addMinutes(prevIshaAfter.end, config.night.afterIshaMinutes);
    const end = addMinutes(nextFajrAzan.start, -config.night.beforeFajrMinutes);
    if (end <= start) return null;
    return { state: 'NIGHT', start, end, prayer: null, meta: { nextFajr: nextFajrAzan.start } };
  }

  // Builds the merged, sorted segment timeline covering yesterday →
  // tomorrow for `now`'s zone, handling month-boundary data loads.
  async function loadTimeline(zone, now, config) {
    const dates = [addDays(now, -1), addDays(now, 0), addDays(now, 1)];
    const rows = await Promise.all(dates.map(d => loadRowForDate(zone, d).catch(() => null)));
    const plans = dates.map((d, i) => buildDayPlan(d, rows[i], config));
    const segments = [...plans[0], ...plans[1], ...plans[2]];
    const n1 = nightSegment(plans[0], plans[1], config); if (n1) segments.push(n1);
    const n2 = nightSegment(plans[1], plans[2], config); if (n2) segments.push(n2);
    segments.sort((a, b) => a.start - b.start);
    return {
      segments,
      rows: { yesterday: rows[0], today: rows[1], tomorrow: rows[2] },
      dates: { yesterday: dates[0], today: dates[1], tomorrow: dates[2] },
    };
  }

  function resolveSegment(now, timeline) {
    return timeline.segments.find(s => s.start <= now && now < s.end) || null;
  }

  function azanEvents(timeline) {
    return timeline.segments
      .filter(s => s.state === 'AZAN')
      .map(s => ({ prayer: s.prayer, jumuah: !!(s.meta && s.meta.jumuah),
                   time: s.start, iqamahTime: (s.meta && s.meta.iqamahTime) || null }));
  }

  function nextAzan(now, events) {
    return events.find(e => e.time > now) || null;
  }

  function prevAzan(now, events) {
    let prev = null;
    for (const e of events) { if (e.time <= now) prev = e; else break; }
    return prev;
  }

  // ── Hijri date (flip-at-Maghrib trick: nudge input +1 day once
  //    local Maghrib has passed, since Intl's islamic-umalqura
  //    calendar rolls over at Gregorian midnight) ───────────
  // Formatters are locale-fixed ('en-u-ca-islamic-umalqura' gives stable
  // numeric fields regardless of display language) so they're built once
  // and reused — ticking every second must not allocate new Intl objects.
  let _hijriFmts = null;
  function hijriFormatters() {
    if (!_hijriFmts) {
      _hijriFmts = {
        day: new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric' }),
        month: new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric' }),
        year: new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { year: 'numeric' }),
      };
    }
    return _hijriFmts;
  }

  function hijriInfo(now, config, todayMaghrib, pack) {
    let ref = new Date(now);
    if (config.hijri.flipAtMaghrib && todayMaghrib && now >= todayMaghrib) {
      ref = new Date(ref.getTime() + 86400000);
    }
    ref = new Date(ref.getTime() + (config.hijri.offsetDays || 0) * 86400000);
    try {
      const fmt = hijriFormatters();
      const day = fmt.day.format(ref);
      const monNum = +fmt.month.format(ref);
      const year = fmt.year.format(ref).replace(/\s*AH\s*$/i, '').trim();
      const months = (pack && Array.isArray(pack.hijriMonths) && pack.hijriMonths.length === 12) ? pack.hijriMonths : HIJRI_MONTHS;
      const era = (pack && pack.labels && pack.labels.hijriEra) || 'AH';
      const monthName = months[monNum - 1] || '';
      return { day, monthName, year, text: `${day} ${monthName} ${year} ${era}` };
    } catch (e) {
      return { day: '', monthName: '', year: '', text: '' };
    }
  }

  function ramadanTimes(row, dateObj, config) {
    const fajr = parseTime(row.fajr, dateObj);
    const imsak = addMinutes(fajr, -2);
    const iftar = parseTime(row.magrib, dateObj);
    return { imsak: formatTime(imsak, config), iftar: formatTime(iftar, config), imsakDate: imsak, iftarDate: iftar };
  }

  global.SBEngine = {
    DATA_BASE, MON_SHORT, PRAYERS, SALAH, LUHA_OPEN_MINUTES,
    pad2, padZone,
    parseTime, addMinutes, addDays, roundUpTo, jumuahPlan,
    formatTime, formatClock, fmtCountdown,
    loadMonth, rowForDate, loadRowForDate,
    resolveIqamahRule, computeIqamah, iqamahAfterAzanScreen, fixedIqamahWarnings, loadYearMonths,
    buildDayPlan, buildJumuahCycle, nightSegment,
    loadTimeline, resolveSegment, azanEvents, nextAzan, prevAzan,
    hijriInfo, ramadanTimes,
  };

})(window);
