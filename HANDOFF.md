# Handoff: Salah Board, 2026-12-25 23:28, Sonnet 5.6

## State
- Newest release: v1.1.1 (tag and GitHub release, 13 December).
- Merged past it, not released: a 4xx for a bad Content-Length, the tests workflow, docs.
- Which release the pilot board runs is not recorded. It was on v1.1.0 on 13 December
  ([#23](https://github.com/msfrox/Salah-board/issues/23)), where only the General settings
  tab opens. If it still is, update it from a console
  ([INSTALL-DEBIAN](deploy/linux/INSTALL-DEBIAN.md), "Updating an installed board").
- The `debug-latest` APK packs `display/` and `admin/` but rebuilds only when `android/` or
  its workflow changes, so it lags the web app.

## Next
- Confirm the pilot board's release, then check there that the server log shows
  `timetable auto-check` a few minutes after start.

## Checked
On 25 December, on this branch:
- `node --test tests/*.test.mjs`: 52 pass.
- `python3 -m unittest discover -s tests -p 'test_*.py'`: 66 pass.
- `python3 -m unittest discover -s tools -p 'test_*.py'`: 14 pass.
- `sync-data.py --check`: ok. `--check-published`: ok (revision 2026-11-26.3, 157 files).
- `deploy/serve.py` on a spare port: `/display/` and `/admin/` answer 200.
- Not checked: the screen by eye, the kiosk installer, any real board, the Android build,
  the repository secrets.

## Held
- Whether transitions default to `lively`: the owner decides after trying them on the board.
- Hall sizing [#11](https://github.com/msfrox/Salah-board/issues/11).

## Gotchas
- Read `docs/LOCAL-CONTEXT.md` first.
- The data host refuses Python's default user agent; keep a User-Agent on download code.
- The spare-tablet checks in `docs/RELEASING.md` (steps 3 and 4) were not run for v1.0.0 or
  v1.1.0.
- In the default theme an 80-character pinned notice wrapped to two lines (seen 7 December,
  not rechecked).

## Resume
Continue Salah Board according to /project-playbook — read ROADMAP.md and HANDOFF.md, then
the open GitHub issues.
