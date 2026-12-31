"""Private, single-household Roadster web app. State never enters the image."""

import gzip
import json
import mimetypes
import os
import re
import threading
import time
from datetime import timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from xml.sax.saxutils import escape

import weather
from i18n import LANGUAGES, default_language, localize_route, message
from routes import BASE, TOWNS, generate

LOCAL = os.environ.get("ROADSTER_LOCAL") == "1"
ROOT = BASE / "web"
FOLDER = Path(os.environ.get("ROADSTER_DATA", "/data"))
LANGUAGE = default_language(FOLDER)
ID = re.compile(r"[0-9a-f]{32}")


def as_gpx(route):
    points = []
    for p in route["visits"]:
        x, y = p["road"]
        points.append(f'<wpt lat="{y}" lon="{x}"><name>{escape(p["title"])}</name></wpt>')
    path = "".join(f'<trkpt lat="{y}" lon="{x}"/>' for x, y in route["line"])
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<gpx version="1.1" creator="Roadster" xmlns="http://www.topografix.com/GPX/1/1">'
        + "".join(points)
        + "<trk><name>"
        + escape(route["title"])
        + "</name><trkseg>"
        + path
        + "</trkseg></trk></gpx>"
    ).encode()


def summary(route):
    r = {k: v for k, v in route.items() if k not in ("line", "score")}
    line = route["line"]
    r["line"] = line[:: max(1, len(line) // 650)] + [line[-1]]
    return r


class Planner:
    def __init__(self, folder):
        folder.mkdir(parents=True, exist_ok=True)
        self.path = folder / "roadster.json.gz"
        self.lock = threading.RLock()
        self.status = ""
        self.error = ""
        self.compared = 0
        self.last_attempt = 0
        self.last_generation = 0
        self.state = dict(
            origin="",
            routes=[],
            archive={},
            liked=[],
            done=[],
            recent=[],
            week="",
            meteo={},
            fetched=0,
        )
        if self.path.exists():
            with gzip.open(self.path, "rt") as f:
                self.state.update(json.load(f))
        elif (BASE / "default.json").exists():
            # Optional local installation bundle, never part of the repository.
            defaults = json.loads((BASE / "default.json").read_text())
            self.state.update({k: defaults[k] for k in ("origin", "routes", "week")})
            self.save()

    def save(self):
        temp = self.path.with_suffix(".tmp")
        with gzip.open(temp, "wt", compresslevel=3) as f:
            json.dump(self.state, f, ensure_ascii=False, separators=(",", ":"))
        temp.replace(self.path)

    def all_routes(self):
        return {r["id"]: r for r in self.state["routes"]} | self.state["archive"]

    def mark(self, rid, key):
        with self.lock:
            route = self.all_routes().get(rid)
            if not route or key not in ("liked", "done"):
                raise ValueError()
            lst = self.state[key]
            if rid in lst:
                lst.remove(rid)
            else:
                lst.insert(0, rid)
            if rid in self.state["liked"] or rid in self.state["done"]:
                self.state["archive"][rid] = route
            else:
                self.state["archive"].pop(rid, None)
            self.save()

    def schedule(self, origin=None, force=False):
        with self.lock:
            if self.status:
                return False
            s = self.state
            stamp = time.time()
            code = origin or s["origin"]
            if not isinstance(code, str) or code not in TOWNS:
                raise ValueError()
            week = weather.now().strftime("%G-%V")
            build = force or origin is not None or not s["routes"] or week != s["week"]
            if build and stamp - self.last_generation < 10:
                return False
            if not (force or origin) and (
                stamp - self.last_attempt < 300 or (not build and stamp - s["fetched"] < 5400)
            ):
                return False
            self.last_attempt = stamp
            if build:
                self.last_generation = stamp
            self.status = "search" if build else "refresh"
            self.error = ""
            threading.Thread(target=self.worker, args=(code, build, week), daemon=True).start()
            return True

    def progress(self, n):
        with self.lock:
            self.status = "compare"
            self.compared = n

    def worker(self, code, build, week):
        try:
            s = self.state
            if build:
                with self.lock:
                    recent = (
                        s["recent"][-6:]
                        + s["routes"]
                        + [s["archive"][rid] for rid in s["done"][:6]]
                    )
                routes = generate(code, recent, self.progress)
                if not routes:
                    raise RuntimeError("no valid loop")
                with self.lock:
                    recent = s["recent"] + [summary(r) for r in s["routes"]]
                    s.update(
                        origin=code,
                        week=week,
                        routes=routes,
                        recent=recent[-12:],
                        meteo={},
                        fetched=0,
                    )
                    self.save()
                    if len(routes) < 3:
                        self.error = "partial"
                    self.status = "forecast"
            try:
                data = weather.forecast(s["routes"])
            except (OSError, ValueError, TypeError, KeyError, IndexError) as err:
                print(message("weather_log", LANGUAGE), type(err).__name__, flush=True)
                self.error = "no_weather"
                return
            with self.lock:
                s.update(meteo=data, fetched=int(time.time()))
                self.save()
        except Exception as err:
            print(message("routing_log", LANGUAGE), type(err).__name__, flush=True)
            self.error = "retained" if self.state["routes"] else "failed"
        finally:
            with self.lock:
                self.status = ""

    def view(self, language=LANGUAGE):
        with self.lock:
            s = self.state
            today = weather.now()
            day = today.date()
            rows = []
            fresh = time.time() - s["fetched"] < 10800
            for r in s["routes"]:
                row = localize_route(summary(r), language)
                row["windows"] = (
                    weather.windows(r, s["meteo"], today, language=language) if fresh else {}
                )
                rows.append(row)
            return dict(
                origin=s["origin"],
                routes=rows,
                liked=s["liked"],
                done=s["done"],
                archive=[localize_route(summary(r), language) for r in s["archive"].values()],
                days=[(day + timedelta(days=n)).isoformat() for n in range(7)],
                fetched=s["fetched"] if fresh else 0,
                status=message(self.status, language, n=self.compared),
                error=message(self.error, language),
            )


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Request paths may contain location information.

    def send(self, data, kind="application/json", status=200):
        if not isinstance(data, bytes):
            data = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
        self.send_response(status)
        if (
            "gzip" in self.headers.get("Accept-Encoding", "")
            and len(data) > 2048
            and (
                kind.startswith(
                    ("application/json", "text/", "application/javascript", "application/gpx")
                )
            )
        ):
            data = gzip.compress(data, compresslevel=3)
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Referrer-Policy", "strict-origin")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Cache-Control",
            "private, no-store"
            if kind.startswith(("application/json", "application/gpx"))
            else "no-cache",
        )
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; connect-src 'self' https://data.geopf.fr/wmts; "
            "img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; "
            "frame-ancestors 'self'; base-uri 'none'; object-src 'none'",
        )
        if kind.startswith("application/gpx"):
            self.send_header("Content-Disposition", 'attachment; filename="roadster.gpx"')
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def allowed(self):
        return self.client_address[0] == ("127.0.0.1" if LOCAL else "172.30.32.2")

    def language(self):
        value = parse_qs(urlparse(self.path).query).get("lang", [LANGUAGE])[0]
        return value if value in LANGUAGES else LANGUAGE

    def problem(self, status, key):
        return self.send({"error": message(key, self.language())}, status=status)

    def do_GET(self):
        if not self.allowed():
            return self.problem(403, "denied")
        path = urlparse(self.path).path
        if path == "/api/towns":
            return self.send({k: v["name"] + " (" + v["dept"] + ")" for k, v in TOWNS.items()})
        if path == "/api/state":
            if planner.state["origin"]:
                planner.schedule()
            return self.send(planner.view(self.language()))
        if path.startswith("/api/route/"):
            rid = path.split("/")[-1].removesuffix(".gpx")
            with planner.lock:
                r = planner.all_routes().get(rid)
            if not r:
                return self.problem(404, "missing")
            r = localize_route(r, self.language())
            if path.endswith(".gpx"):
                return self.send(as_gpx(r), "application/gpx+xml")
            return self.send(r)
        file = (ROOT / (path.lstrip("/") or "index.html")).resolve()
        if ROOT not in file.parents or not file.is_file():
            return self.send({}, status=404)
        content = file.read_bytes()
        if file == ROOT / "index.html":
            content = content.replace(b'lang="fr"', f'lang="{LANGUAGE}"'.encode(), 1)
        return self.send(content, mimetypes.guess_type(file.name)[0] or "application/octet-stream")

    def do_POST(self):
        # A non-simple request header prevents cross-origin form submissions.
        if not self.allowed() or self.headers.get("X-Roadster") != "1":
            return self.problem(403, "denied")
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 2048:
                raise ValueError()
            params = json.loads(self.rfile.read(size))
            if not isinstance(params, dict):
                raise ValueError()
            path = urlparse(self.path).path
            if path == "/api/plan":
                if not planner.schedule(params.get("origin"), force=True):
                    return self.problem(409, "busy")
            elif path == "/api/mark" and ID.fullmatch(params["id"]):
                planner.mark(params["id"], params["key"])
            else:
                raise ValueError()
            return self.send(planner.view(self.language()))
        except (TypeError, KeyError, ValueError):
            return self.problem(400, "invalid")


if __name__ == "__main__":
    planner = Planner(FOLDER)
    address = ("127.0.0.1", int(os.getenv("ROADSTER_PORT", "8099"))) if LOCAL else ("0.0.0.0", 8099)
    print(message("ready", LANGUAGE), flush=True)
    ThreadingHTTPServer(address, Handler).serve_forever()
