# Salah Board

A free, open-source prayer-time display for masjids in Sri Lanka: the official
**ACJU** timetable (Shafi'i) on any TV or HDMI screen. It works fully offline,
with no accounts, no cloud and no tracking. It runs in a masjid today on a
Linux kiosk (a small x86 PC or tablet with Debian); an Android TV box is the
planned next platform.

![Frames from the app: the dim night screen changing to the main screen, with screen transitions switched on](review/transitions/wired/wake.jpg)

*Frames captured on 5 December 2026, night screen to main screen. Screen
transitions are off by default.*

## What it does

| Area | Features |
|---|---|
| Times | Live clock, the day's prayer times and sunrise by ACJU zone, next-prayer and iqamah countdowns |
| Around each prayer | Azan screen with dua, dua between azan and iqamah, "straighten the rows", a near-black screen during salah, adhkar afterwards |
| Friday | Sunnah, bayan and khutbah screens, speaker and topic |
| Other times | Ramadan mode (imsak, iftar, iqamah overrides), Luha, night dim, Hijri date with a manual offset |
| Notices | Pinned and rotating notices with date ranges |
| Look | Four themes, four fonts, per-element size and visibility, optional screen transitions |
| Languages | Tamil, Sinhala, English; duas in Arabic |
| Settings | A web page served by the board, usable on the screen or from a phone, behind a PIN |
| Network | Own WiFi hotspot, joining a WiFi network, setting the clock, choosing the display |
| Upkeep | Updates to release tags with "go back"; timetable refresh from [pray.sakina.lk](https://pray.sakina.lk) |

No azan audio: the muezzin calls the azan and the screen only displays.
The language packs are marked unreviewed; have a scholar check them.

To put one up in your masjid, follow [`docs/SETUP-GUIDE.md`](docs/SETUP-GUIDE.md).

## Run it

Needs Python 3 (standard library only). The engine tests need Node (CI uses 22).
There is nothing to install and no build step.

```bash
python3 deploy/serve.py 8080
# board:    http://localhost:8080/display/
# settings: http://localhost:8080/admin/
```

Serve the repo root, not just `display/`, so the board and the settings page are
both reachable. Debug parameters on the board URL: `?t=2026-07-02T12:10` (fake
clock), `?state=between`, `?zone=01`, `?lang=ta`, `?scale=1.2`,
`?transitions=lively|fade|off`.

```bash
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -p 'test_*.py'
python3 -m unittest discover -s tools -p 'test_*.py'
python3 tools/sync-data.py --check            # bundled timetable against its manifest
python3 tools/sync-data.py --check-published  # against the live revision (needs internet)
```

```bash
# Turn a Debian machine into a kiosk (see deploy/README.md).
# not run on 25 Dec 2026: needs sudo and a spare machine
sudo bash deploy/linux/install-kiosk.sh

# Android shell (see android/README.md).
# not run on 25 Dec 2026: no APK build in a docs pass
cd android && ./gradlew :app:assembleDebug
```

## How it is built

| Folder | What is in it |
|---|---|
| `display/` | The screen: plain HTML, CSS and JavaScript. `data/` holds 13 zones x 12 months, `content/` the language packs, `themes/` one folder per theme |
| `admin/` | The settings page |
| `deploy/` | The Linux kiosk: `serve.py` (static files and settings API), updates, timetable refresh, install scripts; also a Windows stop-gap |
| `android/` | A thin Kotlin kiosk shell, not yet verified on a real box |
| `tools/`, `tests/` | Data sync and content review; engine, server and data tests |

The screen state is worked out every second from the config, the timetable and
the clock, so it recovers by itself after a restart. `config.json` is the one
contract between the screen, the settings page and the shell
([schema](docs/CONFIG-SCHEMA.md)). On the kiosk, `serve.py` stores it outside
the repo, and the screen polls it, so a save from a phone appears within
seconds. The board shows the device clock; on a board with no internet, set it
from the settings page.

## How it ships

A push to `main` updates no board. A release is a `vX.Y.Z` tag: a board moves to
the newest one when its caretaker presses Update
([`docs/RELEASING.md`](docs/RELEASING.md)). A new install reads its installer
file (`deploy/linux/preseed.cfg`) from `main`, then moves to the newest tag.

| Workflow | Runs on | What it does |
|---|---|---|
| `tests.yml` | pull requests, pushes to `main` | Node and Python tests, data check |
| `debug-apk.yml` | pushes that touch `android/`, or by hand | Builds a debug APK; from `main`, updates the `debug-latest` pre-release |
| `smoke-test.yml` | such pushes to `main`, or by hand | Starts the app on an emulator |
| `release.yml` | an `android-v*` tag | Builds and signs the Android release |

No workflow runs on a `vX.Y.Z` tag.

| Secret (GitHub Actions) | Used by |
|---|---|
| `SALAH_KEYSTORE_BASE64`, `SALAH_KEYSTORE_PASSWORD`, `SALAH_KEY_ALIAS`, `SALAH_KEY_PASSWORD` | `release.yml`; whether they are set was not checked on 25 Dec 2026 |

## Where to look next

| Doc | Read it when |
|---|---|
| [`docs/SETUP-GUIDE.md`](docs/SETUP-GUIDE.md) | Setting up a board for a new masjid |
| [`docs/CARETAKER-GUIDE.md`](docs/CARETAKER-GUIDE.md) | Looking after a board |
| [`deploy/README.md`](deploy/README.md), [`INSTALL-DEBIAN.md`](deploy/linux/INSTALL-DEBIAN.md) | Installing and running the kiosk |
| [`docs/HARDWARE.md`](docs/HARDWARE.md) | Choosing hardware |
| [`docs/SPEC.md`](docs/SPEC.md), [`docs/CONFIG-SCHEMA.md`](docs/CONFIG-SCHEMA.md) | Changing how the screen behaves |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`decisions/`](decisions/) | Why it is built this way |
| [`admin/api.md`](admin/api.md) | The settings API |
| [`README-designs.md`](README-designs.md) | Themes and look |
| [`docs/LOCAL-CONTEXT.md`](docs/LOCAL-CONTEXT.md) | Local practice (Jumu'ah, wording, display preferences) |
| [`ROADMAP.md`](ROADMAP.md) | What is next |

## License and data

- **Code:** GPL-3.0 ([`LICENSE`](LICENSE)).
- **Timetable:** transcribed from official ACJU timetables, via
  [pray.sakina.lk](https://pray.sakina.lk) (CC BY-NC-SA 4.0). Salah Board does
  not calculate prayer times.
- **Religious text:** duas and reminders carry source references
  (`display/content/`); check them with your local ulama.

Contributions are welcome: themes, Tamil and Sinhala review, testing on other
hardware, and timetable corrections.
