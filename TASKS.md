# Tasks — Salah-board

> **Frozen 10 Dec 2026.** Every card in this file is now an issue on `msfrox/Salah-board`, word for word;
> `docs/issue-map.md` maps each old id to its number. Don't edit this file: new work, bugs and ideas are
> GitHub issues. It is kept as it was, for history.

Cards run in this order. Each is tagged with the model that builds it; effort is `medium`
unless the card says otherwise. Decisions are in `decisions/`. Planned 2026-11-16
(S15).

House rules for every card: `CLAUDE.md`'s golden rules; the display is plain HTML/CSS/JS with
no build step; test at 1366×768; prayer keys are never renamed; no AI attribution in commits.
**The live board is in a masjid: nothing is pushed to it by a build session.** Shehan updates
the board. "Verified" means tested in a browser or a script on the build machine; anything
only the real board can show is written "not verified on the board".

---

### SB-1 — Make the docs describe the project that exists   [Sonnet] · effort medium · ~1 h
**Status 2026-11-18:** Done (`c7b3f74`). Taken from the commits, 2026-11-19 docs pass; the card's own Done-when was not re-run.
Why: README, CLAUDE.md and MILESTONES describe an Android product; a Linux kiosk is what
runs (ADR 0001). The next session would otherwise start in the wrong place.
Context to read: `decisions/0001-…`, `README.md`, `CLAUDE.md`, `docs/MILESTONES.md`,
`deploy/README.md`, `deploy/linux/INSTALL-DEBIAN.md`, `PLAN.md`.
Do: apply ADR 0001 point 3.
Done when: README's status line and "runs on" text match ADR 0001; `CLAUDE.md` "How to work" points to `ROADMAP.md` and
`TASKS.md`; M3 and M4 are marked parked with the ADR number.
Don't: delete `android/` or any doc.

### SB-2 — `tools/sync-data.py`                            [Sonnet] · effort medium · ~1.5 h
**Status 2026-11-18:** Done (`dcc09d9`). Taken from the commits, 2026-11-19 docs pass; the card's own Done-when was not re-run.
Why: the sync tool is PowerShell with a Windows path and no integrity check (ADR 0002).
Context to read: `decisions/0002-…`, `tools/sync-data.ps1`, Prayer-Time-Site
`decisions/0001-…` and `data/SCHEMA.md` (once PT-1 exists).
Do: ADR 0002 point 2. Flags: `--from <dir>`, `--url <base>`, `--engine`, `--check` (verify
the bundled set against its manifest, exit 0/1). If the source has no `manifest.json` yet
(PT-1 not live), build one locally from the files and say so in the output. Remove the
PowerShell script and update every doc that names it.
Done when: `--from ../Prayer-Time-Site/data` on a clean tree reports "no changes" (the copies
are identical today); corrupting one bundled file makes `--check` exit 1 and name it; a
unit test with a temporary HTTP server covers download, checksum mismatch (nothing is
replaced) and a partial download; runs under plain `python3` with no installs.
Don't: reformat the JSON files; checksums must match the source byte for byte.

### SB-3 — Vendor `pt-core.js`; engine becomes an extension   [Sonnet] · effort medium · ~3 h
**Status 2026-11-18:** Done (`dfd1eef`, `e47aa8f`, `79d47c1`). Taken from the commits, 2026-11-19 docs pass; the card's own Done-when was not re-run.
Why: the engine is a drifting hand copy of the site's (ADR 0002 point 5).
Context to read: `decisions/0002-…`, `display/js/engine.js`, `display/js/state.js`,
Prayer-Time-Site `assets/js/pt-core.js` and `assets/js/PT-CORE.md`.
Do: first write characterisation tests for the current `engine.js` (a dev-only test runner,
`node --test`, no dependency, no change to how the display is served): next prayer, after-Isha
rollover including month and year end, iqamah for each prayer, Ramadan overrides, Jumu'ah.
Then vendor `pt-core.js` unmodified, reduce `engine.js` to iqamah/Jumu'ah/Ramadan logic on
top of `PT`, and add the script tag.
Done when: the characterisation tests pass unchanged before and after the swap; `diff` of
the vendored file against the site's is empty; a full `?t=` day walk in a browser at
1366×768 shows the same states as before (list the times walked in the commit body).
Don't: start before PT-3 is merged (the site's file needs `PT.configure`); if it is not,
stop after the characterisation tests and commit those. Don't edit the vendored file.

### SB-4 — Caretaker PIN on the settings API               [Opus] · effort medium · ~2.5 h
**Status 2026-11-18:** Done (`ac55068`). Taken from the commits, 2026-11-19 docs pass; the card's own Done-when was not re-run.
Why: every `/api/*` route on the board is open to the whole network (ADR 0001 point 5).
Context to read: `decisions/0001-…`, `deploy/serve.py` (all routes), `admin/` (how it calls
the API), `deploy/linux/install-kiosk.sh`, `docs/CONFIG-SCHEMA.md`.
Do: a PIN (6 digits or more) set at install and changeable from the settings page, stored as
a salted hash in `~/.config/salahboard/`, outside `config.json` so an exported config never
carries it. `POST /api/login` returns a session cookie; every route that changes anything or
reveals the WiFi or hotspot password requires it; the routes the display itself polls
(`GET /api/config`, `GET /api/preview`, `GET /api/time`) stay open but `GET /api/config`
must not include secrets. Lock out for a growing delay after wrong PINs. A documented reset:
a file the installer can drop on the board over SSH or USB. The gear button on the board's
own screen still opens settings, and still asks for the PIN.
Done when: a script hits every route without a session and gets 401 on all but the three
display routes; with a session all work; five wrong PINs produce a delay; the display loads
and updates from a saved config with no session; an existing board with no PIN set shows a
"set a PIN" screen instead of being locked out; `CONFIG-SCHEMA.md` and `admin/api.md` updated.
Don't: put the PIN in `config.json`, in the repo, or in a URL. Don't break the hotspot
first-run flow (a masjid with no network must still reach settings). Not verified on the
board until Shehan updates it.

### SB-5 — On-board timetable refresh                       [Opus] · effort medium · ~3 h
**Status 2026-11-18:** Done (`ebe1a0f`, `558bda5`). Taken from the commits, 2026-11-19 docs pass; the card's own Done-when was not re-run.
**Needs Prayer-Time-Site PT-1 live at `https://pray.gear.lk/data/manifest.json`.**
Why: a board must be able to take an ACJU revision without a program update (ADR 0002).
Context to read: `decisions/0002-…` points 3 and 4, `deploy/serve.py`, `display/js/engine.js`
(data path), `admin/` Network tab, SB-2's code (reuse it), SB-4 (the routes need the PIN).
Do: `GET /api/data` (bundled and active revision, whether a newer one is available, when
last checked) and `POST /api/data/refresh` and `/api/data/rollback`, per ADR 0002 point 3;
the data folder indirection of point 4; a card on the settings page.
Done when: tests with a local HTTP server cover: newer manifest → verified swap; one bad
checksum → nothing changes; power-cut simulation (kill mid-download) → old set intact;
rollback restores the previous set; offline → the card says so and nothing breaks; the
display reads the active set; the bundled set is never modified (`git status` clean after a
refresh).
Don't: refresh automatically. Don't write inside the repo folder.

### SB-6 — Content review sheets                            [Sonnet] · effort medium · ~1.5 h
**Status 7 Dec 2026:** done (6080228, on main): `tools/review-content.py` exports and imports the review sheets; sheets are in `review/content/`; packs stay `reviewed: false` until a reviewer returns a sheet. Detail 2026-11-21: built here: a shared review tool does not exist yet, so `tools/review-content.py`
(+ `review-content.sh`, tests in `tools/test_review_content.py`) is self-contained and stdlib-only; fold it into a shared review tool later if other masjids want one. Sheets are in `review/content/` (en, ta, si; 63 rows each, unreviewed
and unedited). The packs still say `reviewed: false` because no reviewer has returned a sheet: `meta.reviewed`
flips only on an import with `--reviewer` and a complete sheet. Shehan said (18 Nov) the duas were reviewed with
the imam: the imam's returned sheet is what records it.
Why: all three language packs are `reviewed: false`, and they hold duas (golden rule 7).
Context to read: `display/content/README.md`, `display/content/*.json`.
Do: add a JSON-pack adapter to a review tool (not built yet) and a thin `tools/review-content.sh` here that calls it.
The sheet for religious text gets two extra columns: the source reference already in the
pack, and "reference checked (yes/no)". English is reviewed too. Export the three sheets.
Done when: export → import with no edits changes nothing; `reviewed` flips to true only
through an import that carries a reviewer name; sheets committed under `review/`.
Don't: correct, add or "improve" any dua or translation. Unsourced text is listed for the
reviewer, never fixed.

### SB-7 — Release by tag; update to the newest tag         [Opus] · effort medium · ~2.5 h
**Status 2026-11-18:** Done (`ec936b2`). Taken from the commits, 2026-11-19 docs pass; the card's own Done-when was not re-run.
Why: the Update button pulls `main`, so work in progress can reach a masjid (ADR 0001 point 4).
Context to read: `decisions/0001-…`, `deploy/serve.py` (`_update`), `deploy/linux/firstboot.sh`,
`deploy/linux/install-kiosk.sh`, `deploy/linux/INSTALL-DEBIAN.md`.
Do: `_update` fetches tags and checks out the newest `vX.Y.Z`, records the previous one, and
the settings page shows current version, available version and "go back". `--check` the
bundled data (SB-2) after an update and refuse to stay on a release whose data fails.
`firstboot.sh` installs the newest tag. Write `docs/RELEASING.md` (checklist: tests, day
walk at 1366×768 in every theme, airplane test from M4's acceptance list re-run on the Linux
kiosk, tag, release notes).
Done when: in a scratch clone with two fake tags, update moves to the newer and rollback
returns; an update with a dirty tree fails cleanly with a message the caretaker can read;
`RELEASING.md` exists.
Don't: tag v1.0.0. That is Shehan's, after SB-8 and the reviews. Not verified on the board.
**v1.0.0, 8 Dec 2026:** Shehan, 7 Dec (question K35b): "A. Tag 1.0.0 now; the release note says the two tablet
checks were not run." Tagged `v1.0.0` on 8 Dec (steps 1 re-run on the tagged commit and passing; step 2 from 7 Dec on
`04dcae1`, docs-only since; steps 3-4, the airplane and update tests on a spare tablet, not run), pushed. SB-8 and the
language-pack reviews stay open.

### SB-8 — Theme sizing in the hall; caretaker guide        [Opus] · effort medium · ~2 h
**Status 2026-11-21:** Not started; parked by Shehan on 20 Nov ("later"). Needs hall photos.
**Needs Shehan at the board (or photos from the hall).**
Why: HANDOFF's one deferred item; and the printed guide is the v1.0 acceptance test.
Context to read: previous `HANDOFF.md` "Deferred" (in git history after SB-1), `PLAN.md`
"Theme scale", `docs/CARETAKER-GUIDE.md`, `docs/HARDWARE.md`.
Do: with Shehan's photos, set each of `classic`, `led`, `mono` to a coefficient that reads
from the back row, one theme at a time with a screenshot check at 1366×768; finish the
caretaker guide for the Linux kiosk (PIN, hotspot, update, timetable refresh, what to do
after a power cut) and export its text for Tamil and Sinhala review with SB-6's sheets.
Done when: Shehan says each theme reads from the back of the hall; the guide covers every
settings tab.
Don't: apply the default theme's 2.05× to the others (their layouts were not designed for it).

### SB-9 — Android: find the box, then finish the shell     [Opus] · effort medium · ~1 h now, more later
**Status 2026-11-18:** Part 1 done (the Android box shop checklist); the rest of the card has no commit (`c44c0b6`). Taken from the commits, 2026-11-19 docs pass; the card's own Done-when was not re-run.
**Needs Shehan to find a box.** Shehan, 18 Nov 2026: "android is not parked. the linux is a
stop gap till i find the right android box. sadly still havent found it yet." (ADR 0001,
Amendment 1.)
Why: Android is the target; the Linux kiosk is the interim board.
Context to read: ADR 0001 Amendment 1, `docs/HARDWARE.md`, `android/README.md` ("What's
unverified"), `docs/MILESTONES.md` M3 and M4, `docs/LOCAL-CONTEXT.md` §1 and §7.
**The box must** (a checklist Shehan can take to a shop; part 1 of this card writes it into
`docs/HARDWARE.md`):
- Android 8.0 or newer (the shell's `minSdk 26`, the floor for the no-WiFi hotspot), 2 GB RAM
  or more, HDMI out at 1366×768 or 1920×1080, WiFi that can run a hotspot.
- Let you install an APK from a USB stick or a download (sideloading not locked), and let
  you pick a different **Home app** and keep it ("Always"). Some TV boxes lock their
  launcher; those can't be used.
- Have an Android System WebView (or Chrome) that can be updated, recent enough to run the
  display: test by opening the board's display page in the box's browser before buying.
- **Turn itself on when power returns** after a full cut (LOCAL-CONTEXT §7: the tablet
  doesn't, and that is the main weakness of the interim board).
- Nice to have: a clock battery, Ethernet, a remote with a Menu key.
Do (once a box is in hand): run `android/README.md`'s "What's unverified" list and M3/M4's
acceptance on it; port SB-4 (PIN) and SB-7 (release by tag) to the shell's server so both
platforms share `admin/api.md` exactly; decide whether APK versions share the `vX.Y.Z`
numbers (today APKs use `android-vX.Y.Z`); a migration note for moving a masjid from the
Linux board (export config, PIN set again).
Done when (part 1, can be done now): the checklist above is in `docs/HARDWARE.md` and
`docs/CARETAKER-GUIDE.md` says which board each section is for. (Part 2: M3/M4 acceptance
ticked on the chosen box.)
Don't: start Kotlin work before a box is chosen. Don't move display logic into Kotlin.

### SB-10 — Ready for other masjids                         [Opus] · effort medium · ~3 h
**Status 2026-11-18:** Done (first-run setup and SETUP-GUIDE.md) (`de07ea9`, `b4048a3`). Taken from the commits, 2026-11-19 docs pass; the card's own Done-when was not re-run.
Shehan, 18 Nov 2026: "yes right now only one masjidh but make it so i can give this to
others so they can use in their masjidhs as well."
Why: today some of this masjid's choices are built in as defaults, and the setup guides
assume Shehan.
Context to read: `docs/LOCAL-CONTEXT.md`, `display/js/config.js` (defaults),
`deploy/linux/preseed.cfg`, `deploy/linux/install-kiosk.sh`, `docs/CARETAKER-GUIDE.md`,
`docs/HARDWARE.md`.
Masjid-specific spots known on 18 Nov 2026:
- **Jumu'ah defaults are this masjid's practice** (`config.js`): bayan 12:15 PM, iqamah fixed
  1:00 PM, khutbah 7 min, sunnah 5 min, and the order azan → sunnah → bayan → khutbah. Other
  masjids put the bayan before the azan, or derive the iqamah from the azan.
- **Iqamah defaults** (Fajr +30, Luhr/Asr +20 rounded to 5, Magrib +10, Isha fixed 7:15 PM),
  Luha 20 min after sunrise, Ramadan Magrib +20: this masjid's, presented as everyone's.
- **Zone 01 and English** as defaults; the masjid name is blank (good).
- **The default theme's sizes were tuned in this hall** ("field-tuned landscape sizes the
  defaults") and its background is **this masjid's rosette** (`display/themes/default/assets/`).
- **The automated installer** (`preseed.cfg`) did not ask for a login password, clones from `msfrox/Salah-board`, and assumes `/home/board/Salah-board`.
- Hijri offset is set by hand every month (LOCAL-CONTEXT §3, §7 open idea).
- `docs/CARETAKER-GUIDE.md` is Android-era and assumes a helper who knows the project.
Do: a **first-run setup** on the settings page (masjid name, zone, language, then Jumu'ah
and iqamah practice with the current values offered as one example, not silently assumed);
the installer asks for the login password (or forces a change at first login); a
`docs/SETUP-GUIDE.md` a stranger can follow from "buy a box" to "board on the wall",
including the PIN; LOCAL-CONTEXT stays as *this* masjid's record and the defaults point to
it as an example.
Done when: a fresh install with no config walks through first-run setup before showing
times; no default silently encodes this masjid's Jumu'ah practice; the preseed has no fixed
password; someone who has never met Shehan can follow the guide (have a Sonnet agent with
only the repo walk it and list where it got stuck).
Don't: change this masjid's live behaviour: its saved config keeps its values.

### SB-11 — Read prayer data from pray.sakina.lk              [Sonnet] · effort low · ~30 min
**Status 7 Dec 2026:** built (1ccfda6); waiting on his live board update, K29, then confirm the log shows pray.sakina.lk. Detail 5 Dec: built with SB-13 (`DEFAULT_URL` in `deploy/datarefresh.py`; the admin card and api.md say pray.sakina.lk; the auto-check log line names the host). Not pushed. Still to do: confirm on the box after Shehan updates it, then tell the Prayer-Time-Site session gear.lk can retire (PT-6).
Why: Shehan, 2026-11-26, "Yes, redirect pages": pray.gear.lk pages now redirect to pray.sakina.lk. Only `/data/` still answers on gear.lk, and that is for this board. Once the board reads the new host, pray.gear.lk can retire fully.
Do: change the fetch base in `deploy/datarefresh.py` from `https://pray.gear.lk/data/` to `https://pray.sakina.lk/data/` (same manifest and files; confirm with a manual refresh on the box); then tell the Prayer-Time-Site session that gear.lk can retire (its PT-6 card).
Done when: the board refreshes from pray.sakina.lk and the datarefresh log shows the new host.

---

## Waiting on hardware (ADR 0001 Amendment 1)

- **M3 — Android shell APK** and **M4 — time correction and hotspot on Android**: specs
  stay in `docs/MILESTONES.md`; picked up through SB-9 once a box is found.

## Later

Companion mobile app · other madhabs or countries · fleet dashboard · audio to overflow
halls (all from MILESTONES "Later").

### SB-13 — The timetable refreshes itself                    [Opus plan, then Sonnet] · effort medium · ~2 h
**Status 7 Dec 2026:** done (1ccfda6, on main): the board refreshes its own timetable, never between azan and end of salah; tests with the clock moved pass; updating the live board is K29. Detail 5 Dec: built (Opus, one session).
Plan as built: `Store.auto()` in `deploy/datarefresh.py` checks when due (12 h after a check that reached the server, 1 h after one that did not, first check 5 min after the server starts; `serve.py` asks every 10 min) and takes a different revision through the same `refresh()` as the button, under one lock. Offline: nothing happens, no error on the board (the settings card still says the last check was offline). A revision the caretaker went back from (`declined`) is not retaken by itself; a newer one is, and a manual Update clears it. A timetable change bumps `dataInstance` in `/api/preview` (separate from `instance`); the display reloads on it only when `SBState.reloadSafe()` allows: held through AZAN, BETWEEN, IQAMAH, SALAH, JUMUAH, KHUTBAH, reloads on the first tick after. Reads pray.sakina.lk (SB-11). ADR 0002 Amendment 1 records it.
Tests: `AutoRefreshTest` (10, clock moved) in `tests/test_datarefresh.py`; `reloadSafe` in `tests/engine.test.mjs`. Seen in a browser against a scratch server: update during the azan and during the salah held, reloaded when the salah ended; go back on a normal screen reloaded in about 2 s.
Why: Shehan, 3 Dec 2026, on the "decided on default" list (questions page, K33): *"the timetables has to auto refresh. all else good"*. This overturns the SB-5 default "only when someone presses it".
Do: the board checks for a new timetable by itself (a daily check is enough: times change a few times a year) and takes it without anyone at the board. Keep every SB-5 safety: the full set of 157 files or it is refused, the two-timetable "Go back", the reload after an update. Decide in the plan: what the board does when it is offline (nothing, and no error on screen), and that a refresh never lands inside the azan-to-iqamah window. Pair with SB-11 so it reads `pray.sakina.lk`.
Done when: a board left alone picks up a new revision within a day, shown on a test board or in the tests with the clock moved; the manual Check and Go back still work.
Don't: change his live board until he updates it (tag, then Check, Update, Reload).

### SB-14 — Wire in the screen transitions: mock 3                [Sonnet] · effort medium · ~3 h
Why: Shehan picked on 3 Dec 2026 (questions page, K32): *"Mock 3: the full set, one transition for every screen."* Source: `review/transitions/screens.html`.
Do: build the mock's set into the board display: one transition per screen change, the muted cross-fade for the quiet screens (prayer, night, Jumu'ah, khutbah). A setting to turn them off, and the plain fade as the fallback: cheap hardware may play a rich one badly.
Done when: the whole prayer cycle plays on the dev board as in the mock; measured on the real box before it is the default there.
**Status 7 Dec 2026:** done (d38bcdc): transitions merged to main in v0.11.0, off by default; his 5 Dec answer SB14-look (recorded) parked it as done. Detail 5 Dec 2026: **built, not yet seen on the real box.** `display/js/transitions.js` (hook, one animation per change, muted cross-fade for the quiet screens, generic fallback), `ui.js` runs it after the new screen renders and holds re-renders while it plays, admin Settings has "Screen-change animation" (off / plain fade / animated). Checked headless (Playwright, 1366×768, moving clock) on default, classic, led and mono themes: whole prayer cycle, Luha, night, wake, Jumu'ah, khutbah; frame sheets in `review/transitions/wired/`. **Default stays `off`** (Shehan, 5 Dec 2026, SB14-look: "dont make them the default. ill test live later and report back. but park this as done. i will only come back if there are issues. if not its complete as of now."). **DONE 2026-12-06, parked:** merged to main in v0.11.0; transitions are off unless `transitions.mode` is set or `?transitions=lively`. Reopen only if Shehan reports issues from his live test. Not seen: the real box's speed, and the khutbah and Jumu'ah-bayan changes on a live clock.

### SB-15 — The release carries the current timetable, and refuses a stale one    [Sonnet] · effort medium · ~1 h
Status 2026-12-06: **done, released as v0.11.1.** Shehan, SB15-1 (6 Dec ~11:22): "A. Merge, tag v0.11.1 now." Merged to main, all tests and both `sync-data.py` checks (`--check`, `--check-published`: revision 2026-11-26.3) passed on the tagged commit. Android's `DataRefresh.kt` still names pray.gear.lk, left alone until SB-9. From Prayer-Time-Site ADR 0001 Amendment 1 (rule 5), where it is PT-R2.
Why: `display/data/` is the set a new board starts with and the one a board falls back to. It is revision `2026-11-16.1`; the published one is `2026-11-26.3`. Six bundled files hold times ACJU has since corrected (zone 05 Feb, Apr, Jun, Sep, Nov; zone 10 May). Zone 01, the live board's zone, is identical apart from the new `asrHanafi` field, so the live board shows right times today. A board set up in Kurunegala or Trincomalee district with no internet would not. Nothing in the release steps notices: `sync-data.py --check` only compares the bundle with its own manifest.
Context to read: `decisions/0002-…` (points 1, 2, 5); Prayer-Time-Site `decisions/0001-…` Amendment 1; `tools/sync-data.py`; `docs/RELEASING.md` (the checks block near line 28); `tests/test_release.py`; `deploy/datarefresh.py` (for the User-Agent it already sends).
Do:
1. `tools/sync-data.py`: every `pray.gear.lk` in the help and docstring becomes `pray.sakina.lk`, and `--url` with no value uses `https://pray.sakina.lk/data/`.
2. Run it against the published data with `--engine`, so `display/data/` and its manifest are revision `2026-11-26.3` or whatever is live that day, and `display/js/pt-core.js` is the site's current file (today the only difference is the share text, gear.lk to sakina.lk).
3. A new mode, `sync-data.py --check-published`: fetch the live manifest, compare `revision` and every bundled file's SHA-256, exit 0 when equal, 1 when the bundle is behind (print both revisions and the files that differ), 2 when the site cannot be reached (print "could not check"; never pass silently). Same for the vendored `pt-core.js` against the site's.
4. `docs/RELEASING.md`: `--check-published` joins the checks block. A release is not tagged on exit 1. On exit 2 the release waits, or the person tagging writes in the tag message that the check could not run.
5. Tests with a local fake site (no network in the suite): equal, behind by one file, unreachable.
6. The other `pray.gear.lk` mentions in README, CLAUDE.md, `deploy/README.md`, `docs/ARCHITECTURE.md`, `admin/api.md`, `engine.js`'s header comment: change to pray.sakina.lk. `docs/MILESTONES.md` and both ADRs are history and keep the old address.
Done when: `python3 tools/sync-data.py --check` and `--check-published` both exit 0; `display/data/manifest.json` says the live revision; `cmp` of `display/data/zone05-02.json` against the published file is clean; the three new tests pass with the whole suite (`node --test tests/*.test.mjs`, both `unittest discover` runs); `diff display/js/pt-core.js <the site's>` is empty.
Don't: touch the live board (it takes this on its next Check, Update, Reload, Shehan's hands). Don't show `asrHanafi` anywhere: the display ignores it and that stays. Don't change `deploy/datarefresh.py`'s refresh logic or the "157 files or refuse" rule; if the published set has a different file count than the refresh expects, stop and report. Don't re-encode a data file: byte for byte. No AI attribution in commits; commit locally, no push (public repo), no tag.

## Optional (later, or never)

### SB-12 — Prayer-time refresh when ACJU changes Colombo's times · optional        [Sonnet] · effort low · ~30 min
*Optional (26 Nov): the board shows correct times today; this only matters when ACJU publishes new values for zone 01.*
Why: on 26 Nov Prayer-Time-Site moved to ACJU's 2026-09-15 edition (`pray.sakina.lk` manifest `2026-11-26.3`). Only zones 05 and 10 changed; **zone 01 (Colombo, Gampaha, Kalutara), the only zone the board is used in, did not**, so the board was left as it is (Shehan, 26 Nov: "only push the update to Salah board if any times changed for Colombo. If not, let it be."). Every day also gained an optional `asrHanafi` field the board ignores.
Do, when a zone 01 change is published (check Prayer-Time-Site's `docs/general/acju-recheck.md` or `git diff` of `data/zone01-*.json`): refresh the board's data with its own refresh tool (pair with SB-11 so it reads `pray.sakina.lk`), run the board's file check, and update the live board on the hotspot as in HANDOFF "Updating the live board". Optionally show Hanafi Asr if the masjid asks.
Done when: the board shows the new zone 01 times; nothing else changed.
