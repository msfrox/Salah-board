# Roadmap — Salah-board

One line per item. Full cards are in `TASKS.md`. The original milestone specs (M1–M5) are in
`docs/MILESTONES.md`; `PLAN.md` is the finished history of the Linux kiosk overhaul.

| To do this | Read |
|---|---|
| Anything | `CLAUDE.md` (golden rules), `HANDOFF.md` |
| Local practice and Shehan's preferences | `docs/LOCAL-CONTEXT.md` (read first) |
| Which platform (Linux interim, Android target) | `decisions/0001-…` **Amendment 1** |
| Touch the timetable data or the engine | `decisions/0002-…`, `docs/ARCHITECTURE.md` D6 |
| Display behaviour | `docs/SPEC.md`, `docs/CONFIG-SCHEMA.md` |
| Themes and look | `README-designs.md` |
| Install or update a board | `deploy/README.md`, `deploy/linux/INSTALL-DEBIAN.md` |
| What waits on Shehan | the owner's notes |

## Shipped

- M1 web display and state machine · M1.5 display refinements · M2 settings panel.
- Linux Debian kiosk (sessions 1–4): `serve.py`, hotspot, WiFi join, clock, update and
  reboot buttons, board preview, HDMI hot-plug. Live in a masjid.

## Phase: releases on the interim Linux board; Android when a box is found (ADR 0001 Amdt 1, ADR 0002)

| ID | What | Model | Status |
|---|---|---|---|
| SB-1 | Docs match the project; board details out of HANDOFF | Sonnet | done 2026-11-18 |
| SB-2 | `tools/sync-data.py`, manifest and checksums | Sonnet | done 2026-11-18 |
| SB-3 | Vendor `pt-core.js`; engine as an extension; engine tests | Sonnet | done 2026-11-18 (pt-core 1.0.0 from site `67cb755`) |
| SB-4 | Caretaker PIN on the settings API | Opus | done 2026-11-18 (not verified on the board) |
| SB-5 | On-board timetable refresh and rollback | Opus | done 2026-11-18 (live check ok; swap tested locally; not verified on the board) |
| SB-6 | Content review sheets (en, ta, si; duas) | Sonnet | done 2026-11-21 (tool + sheets; no reviewer has returned one yet) |
| SB-7 | Release by tag; update to newest tag; RELEASING.md | Opus | done 2026-11-18 (not verified on the board) |
| SB-8 | Theme sizing in the hall; caretaker guide | Opus | parked (hall photos, "later" 20 Nov) |
| SB-9 | Android: box checklist now; finish the shell once a box is found | Opus | part 1 done 2026-11-18 (`docs/HARDWARE.md`); part 2 needs a box |
| SB-10 | Ready for other masjids: first-run setup, no masjid-specific defaults, setup guide | Opus | done 2026-11-18 (not verified on a fresh board) |
| SB-11 | Read prayer data from pray.sakina.lk | Sonnet | merged and tagged v0.11.0 2026-12-06; not yet confirmed on the board |
| SB-15 | The release carries the current timetable and refuses a stale one (PT ADR 0001 Amdt 1) | Sonnet | done 2026-12-06, released as v0.11.1 (v1.0.0 tagged 8 Dec) |
| SB-13 | The timetable refreshes itself | Opus | merged and tagged v0.11.0 2026-12-06 (tests with the clock moved; not on the board until he updates it) |

Also shipped after SB-10 (commits only, now recorded): v0.10.0 pushed and tagged 20 Nov; the board's hotspot starts
with a random per-board password (`69a5d0e`); screen-transition mocks in `review/transitions/`: Shehan picked mock 3 on 3 Dec (card SB-14);
not wired in yet.

`PT-1`, `PT-3` are Prayer-Time-Site cards.

## Waiting on hardware

M3 Android shell · M4 Android time correction and hotspot: the target platform, picked up by
SB-9 when a suitable box is found (ADR 0001 Amendment 1).

## Later

See `docs/MILESTONES.md` "Later".
