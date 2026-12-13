# config.json — the single contract

One JSON object shared by display, admin panel and shell. The display must
render sensibly with ANY field missing (defaults below). Version every
breaking change via `configVersion`.

The iqamah, Luha, Jumu'ah and Ramadan defaults are **one example**: the
practice of the first masjid to use the board (`docs/LOCAL-CONTEXT.md`). A new
board offers them in first-run setup for the masjid to confirm or change; they
are never applied without that (card SB-10).

```jsonc
{
  "configVersion": 1,
  "setupDone": true,                  // first-run setup (SB-10). false = setup started
                                      // but not finished. Missing = a config saved
                                      // before setup existed → counts as done. A board
                                      // with NO saved config, or setupDone false, shows
                                      // "not set up yet" instead of times (debug params
                                      // ?t= ?state= ?zone= skip it; ?setup=1 forces it).
  "masjid": {
    "name": "Kollupitiya Jumma Masjid",
    "languages": ["ta", "en"]        // ordered; first = primary UI labels
  },
  "zone": "01",                       // ACJU zone "01".."13"
  "theme": "default",                 // folder name under display/themes/ (default | classic | led | mono)
  "display": { "scale": 1.0,          // UI size multiplier 0.2–5.0 (clamped);
                                      // the theme is already resolution-independent
                                      // (vmin), so scale is a FINE preference on top
                                      // for taste / viewing distance. Debug: ?scale=
              "font": "google-sans-flex" },  // Latin UI font: google-sans-flex | manrope | figtree | noto
                                      // (Tamil/Sinhala/Arabic always use the bundled Noto faces)
  "clock": { "format": "12h", "showSeconds": true },  // no AM/PM shown in either mode
  "hijri": { "offsetDays": 0, "flipAtMaghrib": true },

  "transitions": {                    // animation when the screen changes (azan → between …)
    "mode": "off",                    // "off" = hard cut (default until Shehan has seen it on
                                      // the board) · "fade" = the plain fade: the old board
                                      // fades out (opacity only, no blur) · "lively" = mock 3
                                      // (SB-14): one animation per screen change, built from
                                      // the board's own elements (display/js/transitions.js).
                                      // Quiet screens (prayer, night, Jumu'ah, khutbah) always
                                      // get the muted slow cross-fade; a change with no
                                      // animation of its own gets a generic fly-out/build-in;
                                      // any failure falls back to the plain fade.
                                      // Admin: Settings → "Screen-change animation".
                                      // Debug: ?transitions=lively|fade|off
    "fadeMs": 1200                    // plain-fade length, 200–5000; quiet screens use 1.25×
  },                                  // prefers-reduced-motion always means no animation.

  "iqamah": {                         // per prayer; Friday luhr ignored (jumuah wins)
    "fajr":   { "mode": "offset", "minutes": 30, "round": 5 },
    "luhr":   { "mode": "offset", "minutes": 20, "round": 5 },
    "asr":    { "mode": "offset", "minutes": 20, "round": 5 },
    "magrib": { "mode": "offset", "minutes": 10, "round": 0 },
    "isha":   { "mode": "fixed",  "time": "7:15 PM" }   // fixed example
  },

  "screens": {                        // state durations, minutes
    "azan": 5, "iqamahWarning": 2, "after": 10,
    "salahDuration": { "fajr": 10, "luhr": 10, "asr": 10, "magrib": 10, "isha": 12 }
  },

  "jumuah": {
    "enabled": true,
    "bayan": "12:15 PM",               // usual bayan start time; null = no bayan
    "sunnahMinutes": 5,                // at least this much sunnah time after the
                                       // azan screen (late-azan Fridays: the bayan
                                       // starts later instead)
    "iqamahMode": "fixed",             // "fixed" → `iqamah` below; "afterAzan" →
                                       // that Friday's azan + iqamahAfterAzan (falls
                                       // back to azan screen + 10 if that is too soon)
    "iqamah": "1:00 PM",               // fixed set time
    "iqamahAfterAzan": 30,             // minutes, used when iqamahMode = "afterAzan"
    "khutbahMinutes": 7,               // khutbah length → khutbah starts at
                                       // iqamah − this
    "salahDuration": 15,
    // Sequence: azan (that Friday's luhr) → azan screen (screens.azan) →
    // sunnah reminder until the bayan → bayan → khutbah → the fixed `iqamah`.
    // The bayan starts at its time, or after the azan screen + sunnahMinutes
    // if that's later (zone 01: late Dec–Apr, Jun–early Sep) — the iqamah
    // never moves (office lunch hours). Khutbah start is derived. Migration
    // (config.js migrateStored): "bayan": true/false (used briefly) →
    // "12:15 PM"/null; a stored "khutbah" start (used briefly) → iqamah =
    // khutbah + khutbahMinutes.
    "bayanSpeaker": "",                // optional, e.g. "Moulavi Ahmed Rizwan"
    "bayanTopic": "",                  // optional, e.g. "Patience in hardship"
    "bayanDate": null                  // ISO Friday "2026-11-13": speaker/topic show
                                       // only on that date. Admin stamps it on
                                       // save (coming Friday, unless a later one is
                                       // picked) and opens with the fields cleared
                                       // once that Jumu'ah is over → they clear
                                       // themselves weekly. null when both empty.
    // Speaker/topic alternate with the times in the "Jumu'ah today" banner
    // (one-line carousel) and appear on the bayan
    // screen, only when `bayan` is set, and disappear once Jumu'ah salah ends.
    // Jumu'ah azan is NOT separately configured — it's that Friday's own
    // luhr azan time from the zone data (there's no distinct Jumu'ah clock).
  },

  "luha": {
    "enabled": true,                  // full-screen "Luha in MM:SS" countdown, sunrise → Luha
    "showOnMain": true,               // NORMAL, Fajr azan → Luha: next prayer = Luha,
                                      // big times = Sunrise | Luha (instead of Azan | Iqamah),
                                      // countdown to sunrise then to Luha; timetable highlights Sunrise
    "waitAfterSunrise": 20            // minutes; Luha time = sunrise + this (used by both)
  },

  "ramadan": {
    "enabled": false,                 // manual toggle only (moon sighting)
    "showImsak": true,                // Imsak = Fajr − 2 min (ACJU)
    "iqamahOverrides": {              // sparse; same shape as iqamah entries
      "magrib": { "mode": "offset", "minutes": 20, "round": 0 }
    },
    "taraweehNote": { "ta": "...", "en": "Taraweeh after Isha" }
  },

  "night": {
    "dim": true,
    "afterIshaMinutes": 60,           // NIGHT starts after AFTER + this
    "beforeFajrMinutes": 45,          // NIGHT ends this long before Fajr
    "brightness": 10                  // percent, via shell bridge (browser: CSS overlay)
  },

  "notices": [
    {
      "id": "eid-2026",
      "text": { "ta": "...", "en": "Eid salah 7:00 AM at the grounds" },
      "from": "2026-03-18",           // optional ISO dates, inclusive
      "to": "2026-03-20",
      "priority": "high"              // "high" = pinned banner, "normal" = rotation
    }
  ],

  "rotation": {                       // NORMAL-state card rotation
    "seconds": 20,
    "cards": ["timetable", "notices", "jumuah-etiquette"]
  },

  "layout": {                         // per-board fine-tuning (admin → Advanced tab,
                                      // live preview). Every size is a percent of the
                                      // theme's own size, 50–250. The full element list
                                      // (keys, labels, CSS selectors) is LAYOUT_GROUPS
                                      // in display/js/config.js — the single source.
    "normal": {                       // NORMAL screen
      "sizes": {
        "masjidName": 100, "dates": 100, "clock": 100,
        "nextLabel": 100,             // "NEXT PRAYER"
        "nextName": 100,              // e.g. "ZUHR"
        "timeLabels": 100,            // "AZAN" / "IQAMAH"
        "prayerTimes": 100,           // the big azan + iqamah numbers
        "countdown": 100,             // countdown to azan
        "ttLabels": 100, "ttTimes": 100,  // timetable strip names / times
        "jumuahBanner": 100, "pinnedBanner": 100, "ramadanBlock": 100,
        "cards": 100                  // rotating notice / etiquette cards
        // (older configs' single "banners" size is migrated to the three above)
      },
      "show": {                       // false hides the element
        "masjidName": true, "dates": true, "nextLabel": true,
        "countdown": true, "timetable": true, "cards": true
      }
    },
    "screens": {                      // every other screen
      "sizes": {
        "cornerClock": 100,           // time on all transient screens
        "azanTitle": 100, "azanReply": 100, "azanArabic": 100,
        "azanTranslation": 100, "azanDuaTitle": 100, "azanIcon": 100,
        "iqamahLabel": 100, "iqamahCountdown": 100, "betweenReminder": 100,
        "betweenArabic": 100, "betweenTranslation": 100, "sunnahReminder": 100,
        "iqamahTitle": 100, "iqamahLines": 100,       // "straighten the rows"
        "salahClock": 100, "salahLine": 100,
        "afterArabic": 100, "afterText": 100,
        "luhaLabel": 100, "luhaCountdown": 100, "luhaOpen": 100,
        "nightClock": 100, "nightFajr": 100,
        "bayanTitle": 100, "bayanSpeaker": 100, "bayanTopic": 100, "bayanTimes": 100,
        "jumuahQuiet": 100,                           // phones/silence footer (sunnah, bayan)
        "khutbahTitle": 100, "khutbahLine": 100, "khutbahQuiet": 100
      }
    },
    "pattern": {                      // background rosette + glow (default theme),
                                      // admin → Advanced, in each screen's section.
                                      // Defaults: config.js PATTERN_DEFAULTS
      "pages": {                      // per screen; keys = LAYOUT_GROUPS ids:
                                      // normal azan between iqamah salah after luha
                                      // luhaOpen night jumuah (sunnah+bayan) khutbah
        "khutbah": {
          "visibility": 10,           // pattern 0–100 (100 = alpha PATTERN_MAX_ALPHA 0.5)
          "size": 100,                // pattern 50–200 %
          "glow": 40,                 // soft radial glow of the screen's colour behind
                                      // its content, 0–100 (100 = GLOW_MAX_ALPHA 0.45)
          "custom": false,            // false: pattern + glow use the screen's own
                                      // text colour (theme.css --page-c);
          "hue": 40, "saturation": 55 // true: this colour instead (hsl, 62% light)
        }
        // … one entry like this per screen
      }
      // Each screen composes the rosette its own way (themes/default
      // theme.css "Background pattern"): main = medallion off the right
      // edge; azan = bottom corners; iqamah countdown = centred halo;
      // straighten rows = a row along the bottom (the saff); salah = small,
      // half sunk; after = four corners; Luha = rising / risen sun; night =
      // small "moon"; sunnah = left+right pair; bayan = off the left edge;
      // khutbah = faint, centred.
    }
  },

  "time": {                           // display renders now() + offsetMs
    "offsetMs": 0,                    // manual second-level drift correction, set
                                      // from the admin Time tab (privilege-free);
                                      // the ?t= debug clock ignores it
    "ntpEnabled": true,
    "lastSyncISO": null,
    "lastSyncSource": null            // "ntp" | "manual" | null
  }
}
```

## Number limits

Every number a caretaker types has a range; a blank (`null`), a non-number or an
out-of-range value is refused by the admin form and by `PUT /api/config` (`400`,
`errors` lists the problems). Absent keys are skipped. The same table lives in
`SBConfig.numberErrors` (`display/js/config.js`) and `number_errors` (`deploy/serve.py`).

| Field | Allowed |
|---|---|
| `iqamah.<prayer>.minutes`, `ramadan.iqamahOverrides.<prayer>.minutes` (offset mode only) | 0–120 |
| `screens.azan`, `iqamahWarning`, `after` | 0–120 |
| `screens.salahDuration.<prayer>`, `jumuah.salahDuration` | 1–120 |
| `jumuah.khutbahMinutes`, `jumuah.iqamahAfterAzan` (afterAzan mode) | 1–120 |
| `jumuah.sunnahMinutes` | 0–120 |
| `luha.waitAfterSunrise` (when Luha is on) | 0–120 |
| `night.afterIshaMinutes`, `night.beforeFajrMinutes` | 0–360 |
| `night.brightness` | 0–100 |
| `rotation.seconds` | 3–3600 |

## Rules for implementers

- **Defaults:** every field above IS the default (except masjid.name → "").
  `js/config.js` exposes `getConfig()` returning defaults deep-merged with
  stored config. Admin panel edits full objects, never partial paths.
- **Validation:** admin panel validates before save (times parse, iqamah
  sanity, zone exists). Display never shows raw errors on the big screen.
- **Storage:** browser dev = localStorage (`sb_config`); Android = file via
  shell, served at `/api/config`. Same JSON either way.
- **No secrets in config.json.** `GET /api/config` is open (the display polls it
  with no login), and Export writes the same JSON to a file. The caretaker PIN
  lives in `pin.json` beside it (salted PBKDF2 hash, mode 0600, `deploy/pinauth.py`);
  WiFi and hotspot passwords stay in NetworkManager. Never add a password, PIN
  or key field here: put it in its own file and behind the PIN (SB-4).
- **12-hour time strings** ("1:00 PM") to match the data files' format.
