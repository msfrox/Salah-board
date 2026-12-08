# HANDOFF — Salah Board (2026-12-08)

Questions for Shehan are on the questions page (`q open "Salah-board"`), not in this repo.

## State
- v0.11.1 tagged and pushed 2026-12-06 (Shehan, SB15-1: "Merge, tag v0.11.1 now"): SB-15, the bundled timetable is
  revision 2026-11-26.3 (zones 05 and 10 corrected; zone 01 unchanged) and `sync-data.py --check-published` is a
  release check (Prayer-Time-Site ADR 0001 Amendment 1, rule 5). Sits on v0.11.0 (SB-13, SB-11, SB-14).
- SB-14 transitions are OFF by default (`transitions.mode`; `?transitions=lively|fade|off`); parked as done.
- The live board does NOT have v0.11.x until Shehan does Check, Update, Reload on it. Build sessions never push to it.
- Tests: `node --test tests/*.test.mjs` (22) · `python3 -m unittest discover -s tests -p 'test_*.py'` (57) · `python3 -m unittest discover -s tools -p 'test_*.py'` (14).
- A `vX.Y.Z` tag runs no CI (release.yml is `android-v*` only); boards pick the tag up themselves.

## Next
- v1.0.0 tagged and pushed 8 Dec (K35b, "Tag 1.0.0 now"); the tablet checks (steps 3-4) were not run. The live board gets it with Check, Update, Reload (K29).
- Updating the live board (K29, "this week", back 13 Dec): steps in `docs/RELEASING.md` §6.
- Possible fix: a long pinned notice wraps to two lines in the default theme (LOCAL-CONTEXT §4 says shrink).
- After Shehan updates the board: `journalctl` for the server shows `timetable auto-check (https://pray.sakina.lk/data/)` within ~5 min; then SB-11's last step (tell Prayer-Time-Site gear.lk can retire, PT-6).
- No GitHub release notes written for v0.11.1 (RELEASING.md §5); add if wanted.
- SB-8 parked (hall photos); SB-9 part 2 needs a box (no Kotlin; `DataRefresh.kt` still names pray.gear.lk).

## Checked
- On the tagged commit: 22 node + 57 + 14 python tests green; `--check` 0; `--check-published` 0 (2026-11-26.3, 157 files, pt-core.js equal).
- Not checked: the RELEASING.md day walk at 1366×768 (data-only change); not opened on the real box.

## Held
- Transitions default flip to `lively`: Shehan's call after his live test.

## Gotchas
- Read `docs/LOCAL-CONTEXT.md` first. pray.gear.lk 403s Python's default user agent; keep a User-Agent on download code.
- The old "decided on default" list (SB-4, SB-7, SB-10, SB-13) is in git history: `git show 25a6c15:HANDOFF.md`.

## Resume
Continue Salah-board according to /project-playbook — read ROADMAP.md and HANDOFF.md, then check `q answers`. Model: opus · Effort: medium.
