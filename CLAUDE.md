# Salah Board — instructions for Claude

Open-source masjid prayer display for Sri Lanka (ACJU timetable, Shafi'i).
Web display (`display/`) run as a Linux Debian kiosk (`deploy/`) — the interim
board; an Android TV box (`android/`) is the target, waiting for a suitable box
(`decisions/0001-…`, Amendment 1).
Sister project: **pray.sakina.lk** (`Prayer-Time-Site`) — same data,
same ethos.

## Golden rules — do not violate

1. **The display is plain HTML/CSS/JS.** No framework, no bundler, no build
   step. It must run by serving `display/` with any static server.
2. **Offline-first.** All 13 zones × 12 months of ACJU data are bundled in
   `display/data/`. The app must never *require* internet. Online is only
   for NTP time sync and optional data refresh from pray.sakina.lk.
3. **The shell stays thin.** (Applies equally to `serve.py` and the shell scripts.) Native code only does what the web layer can't:
   kiosk/boot/WebView, admin HTTP server, hotspot, time offset, brightness,
   watchdog. Display logic never goes in Kotlin.
4. **`config.json` is the single contract** between display, admin panel and
   shell. Schema lives in `docs/CONFIG-SCHEMA.md`. Change schema → update
   that doc in the same commit.
5. **No accounts, no cloud, no tracking, no ads.** GPL-3.0.
6. **No azan audio by default.** The muezzin calls live; the screen displays.
7. **Religious content** (duas, texts) lives in `display/content/<lang>.json`
   with source references (hadith numbers). Never invent content; flag
   anything unsourced for review. Shafi'i / ACJU conventions apply.
8. **Prayer keys everywhere:** `fajr, sunrise, luhr, asr, magrib, isha` —
   exactly matching the pray.sakina.lk data files. Don't rename.

## How to work (every session)

0. **Read `docs/LOCAL-CONTEXT.md` first.** It records local practice (e.g.
   how Jumu'ah runs here), the live board, and the owner's preferences, so
   they never have to be repeated. **Keep it updated:** whenever you learn
   something new about local practice, the community, the board, or how the
   owner wants things done, add or correct it there in the same commit.
1. Read `ROADMAP.md` and `HANDOFF.md`, then the card in `TASKS.md` you are doing. Read ONLY
   the docs the card links. Keep sessions small. (`docs/MILESTONES.md` holds the original
   M1–M5 specs; M3/M4 wait for a box — card SB-9 — so don't start Kotlin work.)
2. Implement against the card's "Done when". All must pass before marking it done.
3. Test in a normal desktop browser first. Use the debug URL params:
   `?t=2026-07-02T12:10` (fake clock), `?state=between` (force a state),
   `?zone=01` (override zone). Keep them working.
   **Always test at 1366×768** — the most common resolution on the local
   TVs masjids use. Every visual change must be checked there (all themes,
   all states, with banners on), in addition to any other sizes.
4. The live board is in a masjid: build sessions never push to it. Don't start Android
   work (M3/M4) until SB-9 names a box.

## Repo layout

```
display/            The screen. index.html + js/ + themes/ + content/ + data/
display/data/       ACJU zone JSONs — synced by tools/sync-data.py. NEVER hand-edit.
display/content/    Language packs (duas, labels, screens) — en/ta/si + Arabic inline.
display/themes/     One folder per theme (CSS + optional layout overrides).
deploy/             Linux kiosk: serve.py, systemd, Openbox, install scripts (v1.0).
android/            Kotlin shell — the target, waiting for a box (ADR 0001 Amdt 1, SB-9).
docs/               SPEC, ARCHITECTURE, CONFIG-SCHEMA, MILESTONES, HARDWARE, RELEASING,
                    LOCAL-CONTEXT (local practice + owner preferences — read first).
tools/sync-data.py  Syncs data (+ manifest, SHA-256 check) from a sibling Prayer-Time-Site
                    checkout (--from) or https://pray.sakina.lk/data/ (--url).
```

## Data notes

- Zone files: `zoneNN-MM.json` → `{ zone, monthNum, days: [{ date:"1-Jan",
  fajr:"5:00 AM", sunrise, luhr, asr, magrib, isha }] }`. Times are 12-hour
  strings, Asia/Colombo, valid every year (solar). `year` field is metadata.
- The sister repo has a proven DOM-agnostic engine (`assets/js/pt-core.js`):
  parsing, current/next prayer, after-Isha rollover to tomorrow's Fajr,
  Hijri via Intl. **Adapt it, don't rewrite it.** Attribute in the header.
- After-Isha rollover must fetch next month's file when crossing month end.

- **Work is tracked in GitHub issues** (since 10 Dec 2026), named `Salah-board#n`. No new cards, BUGS rows or BACKLOG
  lines: `TASKS.md`, `BUGS.md`, `BACKLOG.md` are frozen; `docs/issue-map.md` maps an old card id to its issue.
  A PR has a Conventional title and `Closes #<n>`; squash-merge. Never assign an issue to a person.
