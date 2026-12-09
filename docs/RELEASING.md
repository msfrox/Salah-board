# Releasing Salah Board

A release is a git tag `vX.Y.Z` on `main`. Boards only ever run a release: the
settings page's *Update* moves a board to the newest tag, and a fresh install
(`firstboot.sh`) starts on it (card SB-7, `deploy/release.py`). Pushing to
`main` reaches no masjid; **pushing a tag reaches every board whose caretaker
presses Update.** So the checklist below is the gate.

Version numbers: `vMAJOR.MINOR.PATCH`. PATCH for fixes, MINOR for a feature or
a timetable revision, MAJOR for anything that needs the installer re-run
(new sudoers rule, new package). `v1.0.0` is Shehan's call, after SB-8 and the
content reviews (the owner's notes). Only `vX.Y.Z` counts: `v1.0`, `v1.0.0-rc1`
and `debug-latest` are ignored by boards. Android tags are `android-vX.Y.Z`
(the APK workflow; Android is the target platform once a box is found, ADR 0001
Amendment 1, card SB-9).

## Checklist

Do these on the exact commit you will tag. Write the results in the release
notes.

### 1. Tests (build machine)

```bash
node --test tests/*.test.mjs                              # engine (20)
python3 -m unittest discover -s tests -p 'test_*.py'      # settings API, PIN, releases
python3 -m unittest discover -s tools -p 'test_*.py'      # data sync
python3 tools/sync-data.py --check                        # bundled timetable vs its own manifest
python3 tools/sync-data.py --check-published              # bundled timetable and pt-core.js vs pray.sakina.lk
```

All must pass. A failing `--check` also makes boards refuse the release.

`--check-published` needs internet. Exit 0: the bundle is the live revision. Exit 1: it is
behind; **do not tag**. Run `python3 tools/sync-data.py --url --engine`, run the tests, commit,
and check again. Exit 2: the site could not be reached ("could not check"); the release
waits, or the person tagging writes in the tag message that the published check could not run.
(Prayer-Time-Site ADR 0001, Amendment 1, rule 5.)

### 2. Day walk at 1366×768, every theme

Serve with `python3 deploy/serve.py 8080` (or any static server) and open
`http://localhost:8080/display/` at a **1366×768** window. For each theme
(`default`, `classic`, `led`, `mono`; switch in settings → Display), step a
weekday and a Friday with `?t=`:

| `?t=` | Expect |
|---|---|
| `2026-07-02T03:30` | night, next is Fajr |
| `2026-07-02T04:40` | Fajr azan → between → iqamah |
| `2026-07-02T06:30` | after sunrise, Luha wait / open |
| `2026-07-02T12:10` | before Luhr |
| `2026-07-02T15:40` | Asr sequence |
| `2026-07-02T18:30` | Magrib (Hijri date flips) |
| `2026-07-02T21:00` | after Isha: tomorrow's Fajr |
| `2026-07-31T21:00` | after Isha on the last of the month: 1 August's Fajr |
| `2026-12-31T21:00` | after Isha on 31 December: 1 January's Fajr |
| `2026-07-03T12:20` | Friday: Jumu'ah flow, khutbah screen |

Then `?state=` for each of `normal, azan, between, iqamah, salah, after,
luha-wait, luha-open, night, jumuah, khutbah` with a notice banner on, and one
pass with Ramadan on. Nothing clipped, overlapping or unreadable.

### 3. Airplane test on the Linux kiosk

M4's acceptance list (`docs/MILESTONES.md`), re-run on the kiosk (a spare
tablet, never the live board):

- [ ] WiFi off and Ethernet out, clock set wrong (`sudo date -s '2025-01-01 03:00'`),
      reboot: the board comes up showing the timetable for the date it believes.
- [ ] With only the board's mouse: open settings, enter the PIN, set the clock
      on the Time tab: the times are right; still right after a reboot.
- [ ] Start the hotspot from the Network tab; a phone joins it and reaches the
      settings page (asks for the PIN).
- [ ] A board with no PIN set shows "Set a settings PIN", not a lock-out.
- [ ] Note anything the Android spec promised that the kiosk lacks (e.g. a
      "clock looks wrong" screen) in the release notes. Don't block on it
      unless it shows a wrong prayer time.

### 4. Update path

On the spare tablet, running the previous release: Network → *Check* → *Update
to vX.Y.Z* → *Reload board*. Then *Go back* → *Reload board*, and forward again. Settings and
PIN survive both ways.

### 5. Tag and notes

```bash
git switch main && git pull
git tag -a vX.Y.Z -m "Salah Board vX.Y.Z"
git push origin vX.Y.Z
```

Release notes (GitHub release on the tag, plain words for a caretaker):
what changed on screen, whether the installer must be re-run (a MAJOR), the
timetable revision (`display/data/manifest.json` → `revision`), known gaps
from step 3.

### 6. The live board

Shehan updates the masjid's board himself, from its settings page, after the
spare tablet has run the release for a day. Build sessions never push to it.

#### Updating the live board (the first time, from a board older than v0.9.0)

For a board with no PIN screen yet. Set the PIN **before** the board restarts on the
new code, so nobody else can choose it first. Join the laptop and the board to your
phone's hotspot, SSH to the board as the kiosk user (not root), then:

```bash
cd ~/Salah-board
git status --short                 # must be empty; if not: git stash
git rev-parse --short HEAD         # note it: this is the way back
git pull --ff-only
python3 deploy/pinauth.py set      # 6-12 digits, typed twice
python3 tools/sync-data.py --check # must say "data check: ok"
sudo systemctl restart salahboard-server
```

Then on a phone: `http://<board>:8080/admin/` asks for the PIN, and the display still
updates. If anything is wrong: `git checkout <the noted commit>` and restart the
service again (`config.json` is untouched either way).

A board that already shows a version line on Settings > Network needs none of this:
**Check for a new version**, **Update**, **Reload board**.

## Release checks

### v1.0.0, tagged 8 Dec 2026

Shehan, 7 Dec 2026 (question K35b): "A. Tag 1.0.0 now; the release note says the two tablet checks were not run."
Step 1 re-run on the tagged commit on 8 Dec: 22 node, 57 and 14 python tests pass; `--check` 0; `--check-published`
0 (2026-11-26.3, 157 files, pt-core.js equal). Step 2 is the 7 Dec walk below (only docs changed since `04dcae1`).
Steps 3 and 4 were **not run** (no spare tablet); the tag message says so.

### v1.0.0, checked 7 Dec 2026 on `04dcae1`

Shehan, 7 Dec 2026 (question K35): "Check the list now and tag it if it passes."

| Step | Result |
|---|---|
| 1. Tests | Pass: 22 node, 57 and 14 python; `--check` 0; `--check-published` 0 (2026-11-26.3, 157 files, engine equal) |
| 2. Day walk 1366x768 | Pass in headless Chromium, 96 screens, four themes, every listed time and state, Ramadan: no script errors, nothing off screen or overlapping |
| 3. Airplane test on a spare tablet | **Not run**: needs the hardware |
| 4. Update path on a spare tablet | **Not run**: needs the hardware (the scratch-clone update and rollback tests in step 1 pass) |

Seen in step 2, not blocking: in the default theme a long pinned notice (80 characters)
wraps to two lines; `docs/LOCAL-CONTEXT.md` section 4 says it should shrink instead.
Also still open: SB-8 (hall sizing, parked) and the language packs say `reviewed: false`.
So no `v1.0.0` tag that day; the choice was question K35b (answered 8 Dec, above).

Question K29 (update the live board), Shehan, 7 Dec 2026: "I will do it this week."
Back on 13 Dec.
