#!/usr/bin/env python3
"""
Salah Board — dependency-free static server for the PC/tablet Linux kiosk.

Why this exists: the display uses fetch() to load its JSON data, content
packs and config, and browsers block fetch() over file://. So the display
folder must be served over HTTP. This is the smallest possible way to do
that with zero installs beyond Python 3 (already present on Linux; a single
download on Windows).

Usage:   python3 serve.py [PORT]
Default port 8080. Binds all interfaces, so a phone on the same WiFi can
also open http://<this-device-ip>:PORT/ to glance at the board or, via
/admin/, configure it.

This is the PC/Linux equivalent of the Android shell's embedded HTTP server
(docs/ARCHITECTURE.md D4/D8). It implements the shared config contract plus
the LAN-only device endpoints the admin panel uses:

Access (card SB-4, deploy/pinauth.py): the display's three routes below marked
"open" need nothing; every other /api/ route needs the caretaker's session
cookie (POST /api/login with the PIN) and answers 401 without it.

  GET  /api/auth            -> open: {pinSet, loggedIn, waitSeconds}
  POST /api/login           -> open: {pin} -> session cookie | 401 | 429 (wait)
  POST /api/logout          -> end this session
  POST /api/pin             -> {pin, current?}: set the first PIN (open while none
                               is set), or change it (session + current PIN)
  GET  /api/config          -> open: the board's stored config.json (single contract)
  PUT  /api/config          -> replace it (a Save from the board OR a phone)
  GET  /api/whoami          -> the phone URL to reach this admin page (+ QR)
  POST /api/display/<mode>  -> switch screen: external | tablet | both | toggle
  GET  /api/time            -> open: the board's current wall clock (for offset sync)
  POST /api/time            -> set the board's system clock (needs sudoers helper)
  GET  /api/hotspot         -> WiFi hotspot status + ssid/password
  POST /api/hotspot/start   -> turn the hotspot on
  POST /api/hotspot/stop    -> turn the hotspot off
  POST /api/hotspot/config  -> set {ssid, password} (and turn it on)
  GET  /api/wifi/scan       -> nearby WiFi networks (read-only nmcli)
  POST /api/wifi/connect    -> join {ssid, password?} an existing network
  GET  /api/preview         -> open: current forced-state preview on the board (or none)
  POST /api/preview         -> push {state, t?, seconds?} to the board (auto-expires)
  GET  /api/version         -> the code running now (git commit at server start), what
                               is on disk after an update (rebootNeeded), and the
                               release status: {current, latest, updateAvailable,
                               previous, …} (no network)
  POST /api/version/check   -> fetch release tags from GitHub, then the same
  POST /api/update          -> move to the newest vX.Y.Z tag; refuses a dirty tree
                               and goes back if the new data fails its check
  POST /api/rollback        -> return to the version before the last update
  POST /api/restart         -> "Reload board": restart this server (picks up
                               updated code) and make the board page reload
                               itself — no full device reboot. Ends PIN sessions.
  POST /api/reboot          -> reboot the whole device
  GET  /api/data            -> prayer timetable: bundled / in-use / previous / newest
                               revision, last check, online (no network; SB-5)
  POST /api/data/check      -> fetch the manifest only, then the same
  POST /api/data/refresh    -> download, verify and swap in the newest timetable
  POST /api/data/rollback   -> go back to the previous timetable (or the bundled one)
                               The server also checks by itself every 12 hours and
                               takes a new timetable the same way (SB-13).

Only /display/ and /admin/ are served as files; the rest of the repo (.git,
deploy/, docs) is not reachable over the network.

A refreshed timetable lives OUTSIDE the repo too (~/.config/salahboard/data/,
deploy/datarefresh.py). When a complete verified set exists there, requests for
/display/data/<file> are answered from it instead of the bundled display/data/;
the display's own code is unchanged. Nothing ever writes inside the repo.

Config is stored OUTSIDE the repo (default ~/.config/salahboard/config.json,
override with $SALAHBOARD_CONFIG) so an update never touches the
masjid's settings. The hotspot/time helpers are called through `sudo -n` and
do nothing unless install-kiosk.sh has added the sudoers drop-in.
"""
import http.server
import json
import os
import posixpath
import shutil
import socket
import socketserver
import subprocess
import sys
import threading
import time
import urllib.parse
from http.cookies import SimpleCookie

import datarefresh
import pinauth
import release

PORT = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 8080

# Serve the whole repo root (not just display/) so /admin/ is reachable on
# the device too. The board itself lives at /display/ . Works regardless of
# where the repo folder was copied.
ROOT = os.path.abspath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
)
DISPLAY_TOGGLE = os.path.join(ROOT, "deploy", "linux", "display-toggle.sh")
HOTSPOT_SH = os.path.join(ROOT, "deploy", "linux", "hotspot.sh")
SETTIME_SH = os.path.join(ROOT, "deploy", "linux", "settime.sh")
REBOOT_SH = os.path.join(ROOT, "deploy", "linux", "reboot.sh")
WIFI_SH = os.path.join(ROOT, "deploy", "linux", "wifi.sh")
VALID_MODES = ("external", "tablet", "both", "toggle")

# ── Preview channel (show a forced state on the BOARD, not the phone) ────────
# The admin Preview tab can push a state here; the display polls /api/preview
# and applies it via its existing ?state= forceState path until `until` passes
# (auto-expiry, so the board can never get stuck on a preview). In-memory only:
# a preview is a transient QA action, never persisted.
_PREVIEW = {"state": None, "t": None, "until": 0.0}
_PREVIEW_LOCK = threading.Lock()
PREVIEW_DEFAULT_SECONDS = 300
PREVIEW_MAX_SECONDS = 3600
# Lowercase/hyphen state keys the admin Preview grid uses; the display's
# forceState() uppercases + underscores them (see display/js/state.js).
VALID_PREVIEW_STATES = {
    "normal", "azan", "between", "iqamah", "salah", "after",
    "luha-wait", "luha-open", "night", "sunnah", "jumuah", "khutbah",
}

CONFIG_PATH = os.environ.get("SALAHBOARD_CONFIG") or os.path.join(
    os.path.expanduser("~"), ".config", "salahboard", "config.json"
)
MAX_CONFIG_BYTES = 512 * 1024  # generous; config is a couple of KB in practice

DATA = datarefresh.Store()   # which timetable the display is served from (SB-5)
AUTH = pinauth.Auth(os.path.dirname(os.path.abspath(CONFIG_PATH)))
# The display polls these with no session; they must never carry a secret.
OPEN_GET = {"/api/config", "/api/preview", "/api/time", "/api/auth"}
OPEN_POST = {"/api/login", "/api/logout", "/api/pin"}  # each checks for itself
STATIC_PREFIXES = ("/display/", "/admin/")


def git_version():
    """The repo's current commit, or None if this isn't a git checkout
    (e.g. a copied folder) or git isn't installed."""
    try:
        r = subprocess.run(["git", "-C", ROOT, "log", "-1", "--format=%H%n%h%n%cI%n%s"],
                           capture_output=True, text=True, timeout=10)
        if r.returncode != 0:
            return None
        full, short, date, subject = (r.stdout.strip().split("\n", 3) + [""] * 4)[:4]
        b = subprocess.run(["git", "-C", ROOT, "rev-parse", "--abbrev-ref", "HEAD"],
                           capture_output=True, text=True, timeout=10)
        return {"commit": full, "short": short, "date": date, "subject": subject,
                "branch": b.stdout.strip() if b.returncode == 0 else ""}
    except (OSError, subprocess.SubprocessError):
        return None


# The version the board is RUNNING: read once when the server starts. An
# update (`git pull`) changes the files on disk, but the board keeps running
# the old code until "Reload board" (or a reboot) — /api/version reports both.
RUNNING_VERSION = git_version()

# Changes every time this server starts. The board reads it from every
# /api/preview poll (every 2 s) and reloads its page when it changes, so a
# server restart ("Reload board", an update, a crash-restart) always brings
# the screen onto the code now on disk.
INSTANCE_ID = f"{os.getpid()}-{time.time():.3f}"

# Changes whenever the timetable in use changes (an update or a go-back, by a
# button or by the automatic check). The board reloads on it too, but holds the
# reload while the azan-to-iqamah window is on screen (display/js/main.js).
DATA_INSTANCE = INSTANCE_ID

AUTO_DATA_START = 300   # first automatic timetable check, seconds after the server starts
AUTO_DATA_TICK = 600    # how often the loop asks the store whether a check is due


def auto_data_step():
    """One automatic timetable step (SB-13). Logs one line when a check ran."""
    global DATA_INSTANCE
    out = DATA.auto()
    if out is None:
        return None
    if out.get("changed"):
        DATA_INSTANCE = f"{os.getpid()}-{time.time():.3f}"
    print(f"timetable auto-check ({out.get('host')}): {out.get('message')}", flush=True)
    return out


def start_auto_data():
    def _loop():
        time.sleep(AUTO_DATA_START)
        while True:
            try:
                auto_data_step()
            except Exception as e:   # never let the loop die; the display is unaffected
                print(f"timetable auto-check failed: {e}", flush=True)
            time.sleep(AUTO_DATA_TICK)
    threading.Thread(target=_loop, daemon=True, name="auto-data").start()


def restart_server(delay=0.5):
    """Replace this process with a fresh copy of serve.py (same port/args),
    after a short delay so the HTTP reply gets out first. Works with or
    without systemd; the listening socket isn't inherited (PEP 446), so the
    new process binds the port cleanly."""
    def _go():
        time.sleep(delay)
        sys.stdout.flush()
        os.execv(sys.executable, [sys.executable, os.path.abspath(__file__)] + sys.argv[1:])
    threading.Thread(target=_go, daemon=True).start()


def lan_ip():
    """Best-effort LAN IP of this device (no traffic actually sent)."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def read_config():
    """Stored config, or None if never saved yet (display then uses defaults)."""
    try:
        with open(CONFIG_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


# ── Sane limits for every number a caretaker types ─────────────────────
# Mirrors SBConfig.numberErrors in display/js/config.js (keep the two in step;
# docs/CONFIG-SCHEMA.md lists the limits). Minutes unless noted. An absent key
# is skipped; null (a blank field), a non-number or a value outside min..max
# is refused, so a bad value never reaches config.json from any client.
MAX_MINUTES = 120
PRAYER_NAMES = {"fajr": "Fajr", "luhr": "Zuhr", "asr": "Asr", "magrib": "Maghrib", "isha": "Isha"}


def number_errors(config):
    """List of plain-language problems with the numbers in a config (empty = fine)."""
    errors = []

    def get(path):
        cur = config
        for k in path.split("."):
            if not isinstance(cur, dict) or k not in cur:
                return None, False
            cur = cur[k]
        return cur, True

    def check(label, path, lo, hi, unit="minutes"):
        v, found = get(path)
        if not found:
            return
        if isinstance(v, bool) or not isinstance(v, (int, float)) or v != v or v in (float("inf"), float("-inf")):
            errors.append(f"{label}: enter a number.")
        elif v < lo or v > hi:
            errors.append(f"{label}: must be between {lo} and {hi} {unit}.")

    def offset_rule(label, base):
        rule, found = get(base)
        if found and isinstance(rule, dict) and rule.get("mode") == "offset":
            check(f"{label} iqamah minutes", base + ".minutes", 0, MAX_MINUTES)

    for k, name in PRAYER_NAMES.items():
        offset_rule(name, "iqamah." + k)
        offset_rule(f"Ramadan override ({k})", "ramadan.iqamahOverrides." + k)
        check(f"Salah duration for {name}", "screens.salahDuration." + k, 1, MAX_MINUTES)
    check("Azan screen", "screens.azan", 0, MAX_MINUTES)
    check("Iqamah warning screen", "screens.iqamahWarning", 0, MAX_MINUTES)
    check("After-salah screen", "screens.after", 0, MAX_MINUTES)
    if get("jumuah.enabled")[0]:
        if get("jumuah.iqamahMode")[0] == "afterAzan":
            check("Jumu'ah iqamah (minutes after the azan)", "jumuah.iqamahAfterAzan", 1, MAX_MINUTES)
        check("Khutbah length", "jumuah.khutbahMinutes", 1, MAX_MINUTES)
        check("Sunnah time", "jumuah.sunnahMinutes", 0, MAX_MINUTES)
        check("Jumu'ah salah duration", "jumuah.salahDuration", 1, MAX_MINUTES)
    if get("luha.enabled")[0] or get("luha.showOnMain")[0]:
        check("Luha wait after sunrise", "luha.waitAfterSunrise", 0, MAX_MINUTES)
    check("Night dimming after Isha", "night.afterIshaMinutes", 0, 360)
    check("Night dimming before Fajr", "night.beforeFajrMinutes", 0, 360)
    check("Night brightness", "night.brightness", 0, 100, "%")
    check("Rotation seconds", "rotation.seconds", 3, 3600, "seconds")
    return errors


def write_config(obj):
    """Atomically persist config.json; raises OSError on a real write failure."""
    os.makedirs(os.path.dirname(CONFIG_PATH), exist_ok=True)
    tmp = CONFIG_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)
    os.replace(tmp, CONFIG_PATH)


def run_helper(script, *args, timeout=25):
    """Call a privileged helper through `sudo -n` (no password prompt). Returns
    (ok, stdout, stderr). If the sudoers drop-in isn't installed, sudo -n fails
    fast and the endpoint reports that cleanly instead of hanging."""
    if not os.path.exists(script):
        return False, "", f"{os.path.basename(script)} not found"
    try:
        r = subprocess.run(
            ["sudo", "-n", script, *args],
            capture_output=True, text=True, timeout=timeout,
        )
        return r.returncode == 0, r.stdout.strip(), r.stderr.strip()
    except (OSError, subprocess.SubprocessError) as e:
        return False, "", str(e)


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        # Never cache: a data refresh or config edit shows up on reload.
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def translate_path(self, path):
        # A refreshed timetable (verified, complete) replaces display/data/ for the
        # display; DATA.active_dir is decided at startup and after each change.
        d = DATA.active_dir
        if d:
            p = urllib.parse.unquote(path.split("?", 1)[0].split("#", 1)[0])
            if p.startswith("/display/data/"):
                name = p[len("/display/data/"):]
                if datarefresh.SERVED.match(name) and os.path.isfile(os.path.join(d, name)):
                    return os.path.join(d, name)
        return super().translate_path(path)

    def log_message(self, *args):
        pass  # keep the console quiet on the kiosk

    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    # ── access ───────────────────────────────────────────────
    def _token(self):
        c = SimpleCookie()
        try:
            c.load(self.headers.get("Cookie") or "")
        except Exception:
            return None
        m = c.get(pinauth.COOKIE)
        return m.value if m else None

    def _bucket(self):
        # The board's own screen is a separate lockout bucket, so guessing
        # from the WiFi can never lock out the caretaker at the board.
        return "local" if self.client_address[0] in ("127.0.0.1", "::1") else "network"

    def _authed(self):
        return AUTH.session_ok(self._token())

    def _deny(self):
        return self._json(401, {"ok": False, "error": "PIN required",
                                "pinSet": AUTH.pin_set()})

    def _cross_site(self):
        """True if a browser says this unsafe request came from another site."""
        origin = self.headers.get("Origin")
        if not origin or origin == "null":
            return origin == "null"
        host = self.headers.get("Host") or ""
        return origin.split("://", 1)[-1] != host

    def _session_json(self, code, obj, token):
        """JSON reply that sets (token) or clears (None) the session cookie."""
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        if token:
            self.send_header("Set-Cookie", f"{pinauth.COOKIE}={token}; Path=/; "
                             f"HttpOnly; SameSite=Strict; Max-Age={pinauth.SESSION_MAX}")
        else:
            self.send_header("Set-Cookie", f"{pinauth.COOKIE}=; Path=/; HttpOnly; "
                             "SameSite=Strict; Max-Age=0")
        self.end_headers()
        self.wfile.write(body)

    def _auth_status(self):
        return self._json(200, {"pinSet": AUTH.pin_set(), "loggedIn": self._authed(),
                                "waitSeconds": AUTH.wait_for(self._bucket())})

    def _login(self):
        obj = self._body_obj()
        if obj is None:
            return
        status, token, retry = AUTH.login(str(obj.get("pin") or ""), self._bucket())
        if status == "ok":
            return self._session_json(200, {"ok": True}, token)
        if status == "nopin":
            return self._json(409, {"ok": False, "pinSet": False, "error": "No PIN is set yet."})
        if status == "locked":
            return self._json(429, {"ok": False, "waitSeconds": retry,
                                    "error": f"Too many wrong PINs. Wait {retry} seconds."})
        return self._json(401, {"ok": False, "waitSeconds": retry, "error": "Wrong PIN."})

    def _logout(self):
        AUTH.logout(self._token())
        return self._session_json(200, {"ok": True}, None)

    def _set_pin(self):
        obj = self._body_obj()
        if obj is None:
            return
        status, token, retry, err = AUTH.change_pin(
            str(obj.get("pin") or ""), str(obj.get("current") or ""),
            self._token(), self._bucket())
        if status == "ok":
            return self._session_json(200, {"ok": True}, token)
        code = {"bad": 400, "denied": 401, "wrong": 401, "locked": 429}[status]
        return self._json(code, {"ok": False, "error": err, "waitSeconds": retry})

    def _static(self, head=False):
        """Serve files from /display/ and /admin/ only."""
        path = self.path.split("?")[0]
        if path in ("/", "/display", "/admin"):
            self.send_response(302)
            self.send_header("Location", "/display/" if path == "/" else path + "/")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        # Check the path the file handler will actually open: decoded and
        # normalised, so "/display/%2e%2e/.git/config" can't climb out.
        real = posixpath.normpath(urllib.parse.unquote(path))
        if path.endswith("/"):
            real += "/"
        if not real.startswith(STATIC_PREFIXES) or "/." in real:
            return self._json(404, {"error": "not found"})
        return super().do_HEAD() if head else super().do_GET()

    def do_HEAD(self):
        return self._static(head=True)

    def _read_body(self):
        """Read and JSON-parse the request body, capped at MAX_CONFIG_BYTES."""
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:   # a non-numeric header is a bad request, not a crash
            return None
        if length <= 0 or length > MAX_CONFIG_BYTES:
            return None
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return None

    def _body_obj(self):
        """The JSON body as a dict ({} when there is none). A body that is valid
        JSON but not an object ([1], "x", 5) answers 400 and returns None."""
        obj = self._read_body()
        if obj is None:
            return {}
        if not isinstance(obj, dict):
            self._json(400, {"ok": False, "error": "body must be a JSON object"})
            return None
        return obj

    # ── GET ──────────────────────────────────────────────────
    def do_GET(self):
        path = self.path.split("?")[0]

        if path.startswith("/api/") and path not in OPEN_GET and not self._authed():
            return self._deny()

        if path == "/api/auth":
            return self._auth_status()

        if path == "/api/whoami":
            ip = lan_ip()
            return self._json(200, {
                "ip": ip,
                "port": PORT,
                "adminUrl": f"http://{ip}:{PORT}/admin/",
                "boardUrl": f"http://{ip}:{PORT}/display/",
            })

        if path == "/api/version":
            installed = git_version()
            return self._json(200, {
                "available": RUNNING_VERSION is not None,
                "running": RUNNING_VERSION,
                "installed": installed,
                "rebootNeeded": bool(RUNNING_VERSION and installed
                                     and installed["commit"] != RUNNING_VERSION["commit"]),
                **self._safe_status(),   # release tags (SB-7)
            })
        if path == "/api/data":
            return self._json(200, DATA.status())
        if path == "/api/config":
            cfg = read_config()
            if cfg is None:
                # Never saved on this board yet — let the display fall back to
                # its built-in defaults / any existing localStorage.
                return self._json(404, {"error": "no config saved yet"})
            return self._json(200, cfg)

        if path == "/api/time":
            return self._json(200, {
                "nowMs": int(time.time() * 1000),
                "iso": time.strftime("%Y-%m-%dT%H:%M:%S"),
                "tz": time.strftime("%Z"),
            })

        if path == "/api/hotspot":
            ok, out, err = run_helper(HOTSPOT_SH, "status")
            if ok and out:
                try:
                    return self._json(200, json.loads(out))
                except ValueError:
                    pass
            return self._json(200, {"available": False, "active": False,
                                    "error": err or out or "hotspot helper unavailable"})

        if path == "/api/preview":
            with _PREVIEW_LOCK:
                remaining = _PREVIEW["until"] - time.time()
                if remaining <= 0:
                    return self._json(200, {"active": False, "instance": INSTANCE_ID,
                                            "dataInstance": DATA_INSTANCE})
                return self._json(200, {
                    "active": True, "state": _PREVIEW["state"],
                    "t": _PREVIEW["t"], "remaining": int(remaining),
                    "instance": INSTANCE_ID, "dataInstance": DATA_INSTANCE,
                })

        if path == "/api/wifi/scan":
            return self._wifi_scan()

        return self._static()

    # ── PUT ──────────────────────────────────────────────────
    def do_PUT(self):
        if self._cross_site():
            return self._json(403, {"ok": False, "error": "cross-site request refused"})
        if not self._authed():
            return self._deny()
        if self.path.split("?")[0] == "/api/config":
            obj = self._read_body()
            if not isinstance(obj, dict):
                return self._json(400, {"ok": False, "error": "body must be a JSON config object"})
            problems = number_errors(obj)
            if problems:
                return self._json(400, {"ok": False, "error": problems[0], "errors": problems})
            try:
                write_config(obj)
                return self._json(200, {"ok": True})
            except OSError as e:
                return self._json(500, {"ok": False, "error": str(e)})
        return self._json(404, {"ok": False, "error": "not found"})

    # ── POST ─────────────────────────────────────────────────
    def do_POST(self):
        path = self.path.split("?")[0]
        if self._cross_site():
            return self._json(403, {"ok": False, "error": "cross-site request refused"})
        if path == "/api/login":
            return self._login()
        if path == "/api/logout":
            return self._logout()
        if path == "/api/pin":
            return self._set_pin()
        if not self._authed():
            return self._deny()
        parts = path.strip("/").split("/")

        # /api/display/<mode>
        if len(parts) == 3 and parts[0] == "api" and parts[1] == "display":
            return self._display(parts[2])

        # /api/time  { "iso": "YYYY-MM-DDTHH:MM:SS" }  -> set the system clock
        if parts == ["api", "time"]:
            return self._set_time()

        # /api/hotspot/<action>
        if len(parts) == 3 and parts[0] == "api" and parts[1] == "hotspot":
            return self._hotspot(parts[2])

        # /api/preview  { state, t?, seconds? }  -> push a forced state to the board
        if parts == ["api", "preview"]:
            return self._preview()

        # /api/wifi/connect  { ssid, password? }  -> join an existing network
        if parts == ["api", "wifi", "connect"]:
            return self._wifi_connect()

        # /api/update  -> move to the newest release tag (SB-7, deploy/release.py)
        if parts == ["api", "update"]:
            return self._update()
        if parts == ["api", "version", "check"]:
            return self._release(release.check)
        if parts == ["api", "rollback"]:
            return self._release(release.rollback)

        # /api/data/{check,refresh,rollback}  -> the on-board timetable (SB-5)
        if len(parts) == 3 and parts[:2] == ["api", "data"] and parts[2] in ("check", "refresh", "rollback"):
            return self._data(parts[2])

        # /api/restart  -> "Reload board": fresh server + the board page reloads
        if parts == ["api", "restart"]:
            restart_server()
            return self._json(200, {"ok": True})

        # /api/reboot  -> reboot the whole device
        if parts == ["api", "reboot"]:
            ok, out, err = run_helper(REBOOT_SH, timeout=10)
            return self._json(200 if ok else 500, {"ok": ok, "output": out,
                              "error": None if ok else (err or "reboot helper unavailable")})

        return self._json(404, {"ok": False, "error": "not found"})

    def _update(self):
        return self._release(release.update)

    def _release(self, fn):
        """Run a release.py action; a ReleaseError is a message for the caretaker."""
        try:
            out = fn(ROOT, os.path.dirname(os.path.abspath(CONFIG_PATH)))
            return self._json(200, {"ok": True, **out})
        except release.ReleaseError as e:
            return self._json(409, {"ok": False, "error": str(e), **self._safe_status()})
        except (OSError, subprocess.SubprocessError) as e:
            return self._json(500, {"ok": False, "error": str(e)})

    def _data(self, action):
        """Run a timetable action; a DataError is a message for the caretaker."""
        global DATA_INSTANCE
        try:
            out = getattr(DATA, action)()
            if out.get("changed"):
                # A new timetable is live: make the board page reload itself
                # (it waits out the azan-to-iqamah window first).
                DATA_INSTANCE = f"{os.getpid()}-{time.time():.3f}"
            return self._json(200, {"ok": True, **out})
        except datarefresh.Offline as e:
            return self._json(200, {"ok": False, "offline": True, "error": str(e), **DATA.status()})
        except datarefresh.DataError as e:
            return self._json(409, {"ok": False, "error": str(e), **DATA.status()})
        except OSError as e:
            return self._json(500, {"ok": False, "error": str(e)})

    def _safe_status(self):
        try:
            return release.status(ROOT, os.path.dirname(os.path.abspath(CONFIG_PATH)))
        except (OSError, subprocess.SubprocessError):
            return {}

    def _display(self, mode):
        if mode not in VALID_MODES:
            return self._json(400, {"ok": False, "error": f"bad mode: {mode}"})
        if not os.path.exists(DISPLAY_TOGGLE):
            return self._json(500, {"ok": False, "error": "display-toggle.sh not found"})
        env = dict(os.environ)
        env.setdefault("DISPLAY", ":0")
        env.setdefault("XAUTHORITY", os.path.expanduser("~/.Xauthority"))
        try:
            r = subprocess.run(
                ["bash", DISPLAY_TOGGLE, mode],
                env=env, capture_output=True, text=True, timeout=15,
            )
            ok = r.returncode == 0
            return self._json(200 if ok else 500, {
                "ok": ok, "mode": mode,
                "output": (r.stdout + r.stderr).strip(),
            })
        except (OSError, subprocess.SubprocessError) as e:
            return self._json(500, {"ok": False, "error": str(e)})

    def _set_time(self):
        obj = self._body_obj()
        if obj is None:
            return
        iso = obj.get("iso")
        if not iso:
            return self._json(400, {"ok": False, "error": "missing iso"})
        ok, out, err = run_helper(SETTIME_SH, iso)
        return self._json(200 if ok else 500, {
            "ok": ok, "output": out, "error": None if ok else (err or "could not set time (sudoers helper installed?)"),
        })

    def _hotspot(self, action):
        if action in ("start", "stop"):
            ok, out, err = run_helper(HOTSPOT_SH, action)
            return self._json(200 if ok else 500, {"ok": ok, "output": out, "error": None if ok else (err or out)})
        if action == "config":
            obj = self._body_obj()
            if obj is None:
                return
            ssid = str(obj.get("ssid") or "").strip()
            password = str(obj.get("password") or "")
            if not ssid:
                return self._json(400, {"ok": False, "error": "ssid is required"})
            if len(password) < 8:
                return self._json(400, {"ok": False, "error": "password must be at least 8 characters"})
            ok, out, err = run_helper(HOTSPOT_SH, "config", ssid, password)
            return self._json(200 if ok else 500, {"ok": ok, "output": out, "error": None if ok else (err or out)})
        return self._json(400, {"ok": False, "error": f"bad hotspot action: {action}"})

    def _preview(self):
        """Push a forced state and/or a test time to the board (or clear it).
        Time only (no state) = the board runs LIVE as if it were that time —
        every screen changes by itself, the clock keeps ticking. Auto-expires."""
        obj = self._body_obj()
        if obj is None:
            return
        t = obj.get("t")
        if obj.get("clear") or not (obj.get("state") or t):
            with _PREVIEW_LOCK:
                _PREVIEW.update(state=None, t=None, until=0.0)
            return self._json(200, {"ok": True, "active": False})
        state = str(obj.get("state") or "").strip().lower() or None
        if state and state not in VALID_PREVIEW_STATES:
            return self._json(400, {"ok": False, "error": f"unknown state: {state}"})
        if t is not None and not (isinstance(t, str) and len(t) <= 25 and t[:4].isdigit() and "T" in t):
            return self._json(400, {"ok": False, "error": "bad time"})
        try:
            seconds = int(obj.get("seconds") or PREVIEW_DEFAULT_SECONDS)
        except (TypeError, ValueError):
            seconds = PREVIEW_DEFAULT_SECONDS
        seconds = max(5, min(PREVIEW_MAX_SECONDS, seconds))
        with _PREVIEW_LOCK:
            _PREVIEW.update(state=state, t=(str(t) if t else None),
                            until=time.time() + seconds)
        return self._json(200, {"ok": True, "active": True, "state": state, "remaining": seconds})

    def _wifi_scan(self):
        """List nearby WiFi networks. Read-only nmcli — no privilege needed, so
        this works even without the sudoers helper (unlike connect)."""
        if not shutil.which("nmcli"):
            return self._json(200, {"available": False, "networks": [],
                                    "error": "NetworkManager (nmcli) not installed"})
        try:
            # SSID last + --escape no so a ':' inside an SSID doesn't break the
            # split (we maxsplit=3 and take the remainder as the SSID).
            r = subprocess.run(
                ["nmcli", "--escape", "no", "-t", "-f",
                 "IN-USE,SIGNAL,SECURITY,SSID", "device", "wifi", "list", "--rescan", "yes"],
                capture_output=True, text=True, timeout=20,
            )
        except (OSError, subprocess.SubprocessError) as e:
            return self._json(200, {"available": False, "networks": [], "error": str(e)})
        best = {}
        for line in r.stdout.splitlines():
            fields = line.split(":", 3)
            if len(fields) < 4:
                continue
            in_use, signal, security, ssid = fields
            if not ssid:  # hidden network — nothing to tap
                continue
            try:
                sig = int(signal)
            except ValueError:
                sig = 0
            cur = best.get(ssid)
            if cur is None or sig > cur["signal"]:
                best[ssid] = {
                    "ssid": ssid, "signal": sig,
                    "security": security.strip(),
                    "open": security.strip() in ("", "--"),
                    "inUse": in_use.strip() == "*",
                }
        networks = sorted(best.values(), key=lambda n: (-n["inUse"], -n["signal"]))
        return self._json(200, {"available": True, "networks": networks})

    def _wifi_connect(self):
        obj = self._body_obj()
        if obj is None:
            return
        ssid = str(obj.get("ssid") or "").strip()
        password = str(obj.get("password") or "")
        if not ssid:
            return self._json(400, {"ok": False, "error": "ssid is required"})
        args = ["connect", ssid, password] if password else ["connect", ssid]
        ok, out, err = run_helper(WIFI_SH, *args, timeout=45)
        return self._json(200 if ok else 500, {
            "ok": ok, "output": out,
            "error": None if ok else (err or out or "wifi helper unavailable (run install-kiosk.sh)"),
        })


# Correct MIME for the assets the display fetches. Some minimal setups serve
# .woff2 as octet-stream, which stricter browsers refuse — pin the real types
# so the bundled fonts (and thus Arabic/Tamil/Sinhala glyphs) always load.
Handler.extensions_map[".json"] = "application/json"
Handler.extensions_map[".woff2"] = "font/woff2"
Handler.extensions_map[".woff"] = "font/woff"
Handler.extensions_map[".svg"] = "image/svg+xml"


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    if not os.path.isdir(ROOT):
        sys.exit(f"display/ not found at {ROOT} — run this from inside deploy/")
    with Server(("0.0.0.0", PORT), Handler) as httpd:
        print(f"Salah Board: serving {ROOT}")
        print(f"  config:   {CONFIG_PATH}")
        print(f"  timetable: {DATA.status()['active']['source']} ({DATA.status()['active']['revision']})")
        print(f"  PIN:      {'set' if AUTH.pin_set() else 'not set (settings page will ask)'}")
        print(f"  board:    http://localhost:{PORT}/display/")
        print(f"  settings: http://localhost:{PORT}/admin/")
        print(f"  network:  http://{lan_ip()}:{PORT}/display/")
        start_auto_data()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
