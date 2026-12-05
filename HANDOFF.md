# HANDOFF — Salah Board

> **Questions for Shehan are on the questions page, not in this repo** (since 3 Dec 2026). `q open "Salah-board"` lists what is open (7 open cards on 3 Dec); `q add "Salah-board" '<card JSON>'` asks him; `q answers`, then `q record`, take his answers. Add no questions file here.

_Replace this file at the end of every session; git history keeps the old versions._

## Current state (2026-12-05 — SB-13 and SB-11 built; not pushed)

- **Read `docs/LOCAL-CONTEXT.md` first.**
- **Built on branch `claude/reverent-hugle-8181aa` (worktree), not pushed, not merged:** SB-13 "the timetable
  refreshes itself" and SB-11 "read from pray.sakina.lk". Pushing (public repo) and tagging are Shehan's call:
  a card on the questions page asks. The live board is untouched.
- **How SB-13 works:** `Store.auto()` in `deploy/datarefresh.py`, called by a loop in `serve.py` every 10 min
  (first after 5 min), checks when due (12 h after a check that reached the server, 1 h after one that did
  not) and takes a different revision through the same `refresh()` as the button. A change bumps
  `dataInstance` in `/api/preview`; the display (`main.js`) holds the reload while
  `SBState.reloadSafe()` says no (AZAN, BETWEEN, IQAMAH, SALAH, JUMUAH, KHUTBAH). `declined` = a revision
  gone back from, never retaken by itself. ADR 0002 Amendment 1. Card status in TASKS.
- **SB-14 (transitions)** is being built in another worktree; SB-13 touched `main.js` only around
  `pollPreview`/`tick` and `state.js` (a new `reloadSafe`), not the transition code. Expect an easy merge.
- **Older local-only commits** (from 21 Nov: random hotspot password, transition mocks, SB-6, docs) may
  still be unpushed on `main`; check `git log origin/main..main` before a push.
- **Tests:** `node --test tests/*.test.mjs` (22) · `python3 -m unittest discover -s tests -p 'test_*.py'`
  (57) · `python3 -m unittest discover -s tools -p 'test_*.py'` (10). All green on 5 Dec.

## Resume

- Next: Shehan answers the push card; after a push and a tag he updates the board (Check, Update, Reload),
  then confirm on the board: `journalctl` for the server shows `timetable auto-check (https://pray.sakina.lk/data/)`
  within ~5 min of start, then SB-11's last step (tell Prayer-Time-Site gear.lk can retire, PT-6).
- SB-14 lands from its own worktree. SB-8 parked (hall photos), SB-9 part 2 needs a box.
- Follow-ups worth a card: a bayan *before* the azan; "This Hijri month began on" (LOCAL-CONTEXT §7);
  folding the review tool into a shared review tool if one is built.

```text
Continue Salah-board according to /project-playbook — read ROADMAP.md and HANDOFF.md in Salah-board, then
check `q answers` for the SB-13 push card and act on it; then confirm SB-13/SB-11 on the board once Shehan has updated it.
Check docs/general/RESEARCH-INDEX.md before researching (it does not exist yet).
Delegate implementation from task cards to Sonnet agents and sweeps to Haiku Explore agents.
Model: opus · Effort: medium — set both before sending.

Context you won't get from the files: SB-13 is on branch claude/reverent-hugle-8181aa, not on main; SB-14 is in
another worktree. pray.gear.lk 403s Python's default user agent (keep a User-Agent on any new download code).
```

## Decided on default — for Shehan to review (in plain words)

Already built; each can be changed. Nothing needs an answer unless it sounds wrong.
(Earlier items, from SB-4 and SB-7, are in this file's git history at `0ab4220`.)

**Ready for other masjids (SB-10)**
- **Your board is never sent through setup.** Only a board that has *never* saved settings
  shows "not set up yet". Your saved settings count as set up.
- **This masjid's times stay as the example.** A new board's settings are pre-filled with
  your iqamah and Jumu'ah practice, labelled "an example from the first masjid", and the
  caretaker has to tick "this matches our masjid" on each page. A board must show
  *something*, and your practice is a real, sensible one.
- **Jumu'ah iqamah can follow the azan** (new choice), for masjids that don't fix it. Yours
  stays a fixed 1:00 PM.
- **A bayan before the azan is not supported yet.** The settings and the guide say so; it is
  a follow-up card if a masjid needs it.
- **The background rosette stays on every board** (it is a general pattern, and it can be
  turned down per screen).
- **The automatic installer asks for the login password** instead of giving every board
  `***REMOVED***`. It stops once for it. Boards always install from `msfrox/Salah-board`.
- **The board's hotspot starts with a random password**, different on every board (20 Nov).
  The caretaker reads it in settings → Network → WiFi hotspot and can change it.

**Timetable refreshes itself (SB-13) — decided on default (5 Dec 2026), not seen by Shehan**
- **Offline, the board does nothing**, and shows no error on the board screen. It tries
  again every hour until it reaches the server; the settings card says the last check was offline.
  *Decided on default (5 Dec 2026), not seen by Shehan.*
- **A new timetable never lands between the azan and the iqamah.** The board holds its reload
  from the azan until the salah is over (Jumu'ah and khutbah too) and reloads straight after.
  The same applies when someone presses Update or Go back in that window.
  *Decided on default (5 Dec 2026), not seen by Shehan.*
- **The check reads pray.sakina.lk** (card SB-11, built with it).
  *Decided on default (5 Dec 2026), not seen by Shehan.*
- Also chosen while building (same status): it checks **twice a day** (every 12 hours), not once,
  so a new revision arrives within half a day; and **a timetable you went back from is never taken
  again by itself** (a newer one is; pressing Update takes it). *Decided on default (5 Dec 2026), not seen by Shehan.*

**Timetable refresh (SB-5)**
- ~~Only when someone presses it.~~ **Changed by Shehan, 3 Dec 2026: "the timetables has to auto refresh. all else good".** Built as SB-13 (above, 5 Dec, not pushed). Everything else in this list he has now seen and accepted.
- **After an update or a go-back the screen reloads itself** within about 2 seconds, so the
  new times show without Reload board (since SB-13: not until the salah is over, if it is on).
- **"Go back" after the first update returns to the timetable that came with the board.**
  Pressing it again goes forward again. The board keeps only two timetables.
- **Any different revision on pray.gear.lk is offered as an update** (no "is it newer"
  guessing), and an update must contain the full set of 157 files or it is refused.
- **"Online" means "the last Check worked".** Opening the page doesn't go online by itself.
- **If a refreshed timetable ever looks wrong at the board:** press Go back; or delete
  `~/.config/salahboard/data/active` over SSH and Reload board (the bundled one returns).

## Picked by Shehan, 3 Dec 2026

- **Screen transitions: mock 3**, the full set, one transition for every screen (K32). Card SB-14.
- **The timetable must refresh itself** (K33). Card SB-13.

## Waiting on Shehan

On the questions page (`q open "Salah-board"`), not in this repo. New on 5 Dec: push and tag SB-13/SB-11.
Also open there: the imam's review sheet; update the live board; hall photos
(SB-8, parked); an Android box (SB-9); tag v1.0.0 when ready.

## Gotchas

- `display/js/pt-core.js` is vendored: never edit it; refresh it with
  `python3 tools/sync-data.py --from ../Prayer-Time-Site/data --engine`. Load order is
  config, pt-core, engine, state, ui, main.
- The display's first-run screen is skipped whenever `?t=`, `?state=` or `?zone=` is in the
  URL, or a preview is running; `?setup=1` forces it. A dev browser with empty localStorage
  shows it on a plain `/display/` URL.
- Download code must send a User-Agent (pray.gear.lk 403s `Python-urllib`).
- `SALAHBOARD_CONFIG` and `SALAHBOARD_DATA` point the server at scratch folders for local
  testing; never test against the real `~/.config/salahboard/`.
- The settings page needs the PIN on the board server; off it (plain static server)
  `auth.js` does nothing and settings save to localStorage.
- `tests/test_serve.py` stubs the privileged helpers and release actions; never let a test
  call the real ones.
- `release.py` leaves the board on a detached HEAD at a tag; use
  `python3 deploy/release.py update`, not `git pull`.
- Masjid settings, PIN, release record and refreshed timetables live in
  `~/.config/salahboard/`, outside the repo.
- One WiFi radio: joining a network or starting the hotspot drops any SSH carried over WiFi.
- The board has no `curl`; use `python3 -c 'urllib…'` or `wget`.
- Never kill Chromium on the board over SSH by matching its command line; kill by pid.
- `docs/CARETAKER-GUIDE.md` is still mostly the Android guide (SB-8 rewrites it);
  `docs/SETUP-GUIDE.md` is the Linux path for a new masjid.
