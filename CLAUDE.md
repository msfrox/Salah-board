# Salah Board: instructions for Claude

Masjid prayer display for Sri Lanka (ACJU timetable, Shafi'i). What it is, the
folders and the commands are in `README.md`. This repository is public.

## Golden rules

1. **The display is plain HTML/CSS/JS.** No framework, bundler or build step; it
   must run from any static server.
2. **Offline-first.** All 13 zones x 12 months are bundled. The app never
   requires internet; online is only for time sync, updates and timetable refresh.
3. **The shell stays thin** (Kotlin, `serve.py`, shell scripts): only what the web
   layer cannot do. Display logic never goes there.
4. **`config.json` is the single contract.** Change the schema, update
   `docs/CONFIG-SCHEMA.md` in the same commit.
5. **No accounts, no cloud, no tracking, no ads.** GPL-3.0.
6. **No azan audio.** The muezzin calls live.
7. **Religious text** lives in `display/content/<lang>.json` with a source.
   Never invent content; flag anything unsourced.
8. **Prayer keys:** `fajr, sunrise, luhr, asr, magrib, isha`. Do not rename.

## How to work

1. Read `docs/LOCAL-CONTEXT.md` first and keep it current: practice and
   project decisions only, no personal details, no masjid's name or town.
2. Read `ROADMAP.md`, `HANDOFF.md` and the GitHub issue you are doing. Read only
   the docs it links.
3. Work is tracked in **GitHub issues** (`Salah-board#n`). `TASKS.md` is frozen
   history: do not edit it or take work from it. `docs/issue-map.md` maps old
   card ids to issues.
4. A PR has a Conventional title and `Closes #<n>`; squash-merge. Never assign an
   issue to a person. No AI attribution in commits or PRs.
5. Test in a desktop browser with `?t=`, `?state=`, `?zone=`; keep them working.
   **Check every visual change at 1366x768**, all themes and states, banners on.
6. A live board is in a masjid: build sessions never push to it. Releasing is
   `docs/RELEASING.md`.
7. No Android work beyond what an issue asks until a box is chosen
   ([#13](https://github.com/msfrox/Salah-board/issues/13)).

## Data

- `display/data/` comes from `tools/sync-data.py`. Never hand-edit it.
- Zone files are `zoneNN-MM.json`: `{ zone, monthNum, days: [{ date: "1-Jan",
  fajr: "5:00 AM", ... }] }`. 12-hour strings, Sri Lanka time, valid every year.
- `display/js/pt-core.js` is copied from the pray.sakina.lk project: refresh it
  with `tools/sync-data.py --url --engine` and extend it in `engine.js`.
- After Isha on the last day of a month, tomorrow is in the next month's file.
