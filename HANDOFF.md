# HANDOFF — Salah Board (2026-12-06)

Questions for Shehan are on the questions page (`q open "Salah-board"`), not in this repo.

## State
- v0.11.0 tagged and pushed 2026-12-06 (Shehan: "Merge, push and tag v0.11.0 now"): SB-13 (timetable refreshes
  itself, never between azan and end of salah) + SB-11 (reads pray.sakina.lk) + SB-14 (screen transitions, mock 3).
- SB-14 transitions are OFF by default (`transitions.mode`; `?transitions=lively|fade|off`). Shehan will test live
  and only come back if there are issues; SB-14 is parked as done.
- The live board does NOT have v0.11.0 until Shehan does Check, Update, Reload on it. Build sessions never push to it.
- Tests: `node --test tests/*.test.mjs` (22) · `python3 -m unittest discover -s tests -p 'test_*.py'` (57) · `python3 -m unittest discover -s tools -p 'test_*.py'` (10).

## Next
- After Shehan updates the board: `journalctl` for the server shows `timetable auto-check (https://pray.sakina.lk/data/)` within ~5 min; then SB-11's last step (tell Prayer-Time-Site gear.lk can retire, PT-6).
- **SB-15, ready to build (Sonnet):** the timetable inside the release is two revisions behind (zone 05 and zone 10 May wrong; zone 01 fine). Re-bundle from pray.sakina.lk and add a release check. Planned 6 Dec, Prayer-Time-Site ADR 0001 Amendment 1.
- SB-8 parked (hall photos); SB-9 part 2 needs a box (no Kotlin until then).

## Checked
- Merged tree: 22 node + 57 python tests green on 2026-12-06. Not opened on the real box.

## Held
- Transitions default flip to `lively`: Shehan's call after his live test.

## Gotchas
- Read `docs/LOCAL-CONTEXT.md` first. pray.gear.lk 403s Python's default user agent; keep a User-Agent on download code.
- The old "decided on default" list (SB-4, SB-7, SB-10, SB-13) is in git history: `git show 25a6c15:HANDOFF.md`.

## Resume
Continue Salah-board according to /project-playbook — read ROADMAP.md and HANDOFF.md, then check `q answers`. Model: opus · Effort: medium.
