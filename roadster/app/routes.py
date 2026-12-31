"""Generate shortlists locally, then compare actual IGN road segments."""

import collections
import itertools
import json
import math
import random
import time
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

BASE = Path(__file__).parent
TOWNS = json.loads((BASE / "towns.json").read_text())
PLACES = json.loads((BASE / "places.json").read_text())
TARGETS = (65, 115, 180)
BANS = [("waytype", "autoroute"), ("nature", "type_autoroutier"), ("nature", "route_empierree")]


def fetch(url, params, timeout=16):
    query = urllib.parse.urlencode(params)
    req = urllib.request.Request(
        url + "?" + query, headers={"User-Agent": "Roadster/1.0 (personal HAOS app)"}
    )
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return json.load(response)


def distance(a, b):
    return math.hypot((a[0] - b[0]) * 73, (a[1] - b[1]) * 111)


def candidates(home, target, recent, used, rng):
    """Favor wide triangles and small towns over long out-and-back spokes."""
    points = [p for p in PLACES if target * 0.065 < distance(p["xy"], home) < target * 0.42]
    choices = []
    n = 2 if target == TARGETS[0] else 3
    for stops in itertools.combinations(points, n):
        if all(s["code"][0] == "c" for s in stops):
            continue
        if len({s["town"] for s in stops}) != n:
            continue
        ordered = list(stops)
        if n == 3:
            # Visit the outer polygon in angular order around its centroid.
            vertices = [home] + [s["xy"] for s in stops]
            x, y = (sum(axis) / 4 for axis in zip(*vertices, strict=True))

            def angle(v, cx=x, cy=y):
                return math.atan2(v[1] - cy, v[0] - cx)

            ordered.sort(key=lambda s: (angle(s["xy"]) - angle(home)) % math.tau)
        shape = [home] + [s["xy"] for s in ordered] + [home]
        legs = [distance(a, b) for a, b in itertools.pairwise(shape)]
        length = sum(legs)
        delta = abs(length * 1.32 / target - 1)
        if delta > 0.15 or min(legs) < 0.07 * target:
            continue
        area = (
            abs(sum(a[0] * b[1] - a[1] * b[0] for a, b in itertools.pairwise(shape))) * 73 * 111 / 2
        )
        if area < length**2 * 0.019:
            continue
        cost = delta * 2 - 3 * area / length**2
        cost += sum(
            0.30 * (p["code"] in recent) + 0.55 * (p["code"] in used) + 0.09 * (p["code"][0] == "c")
            for p in stops
        )
        cost -= 0.055 * len({p["kind"] for p in stops})
        # Paris and its dense inner suburbs are east of this regional catalogue.
        cost += sum(0.3 for x, y in shape[1:-1] if x > 2.05 and 48.69 < y < 49.05)
        cost += rng.random() * 0.32
        choices.append((cost, ordered))
    seen = set()
    for _, ordered in sorted(choices, key=lambda a: a[0]):
        ids = {p["code"] for p in ordered}
        if seen.intersection(ids):
            continue
        seen.update(ids)
        if rng.random() < 0.5:
            ordered.reverse()
        yield ordered


def coord(xy):
    return ",".join(map(str, xy))


def calculate(home, stops):
    rules = [
        json.dumps(
            dict(constraintType="banned", key=k, operator="=", value=v), separators=(",", ":")
        )
        for k, v in BANS
    ]
    params = dict(
        resource="bdtopo-pgr",
        start=coord(home),
        end=coord(home),
        intermediates="|".join(coord(p["xy"]) for p in stops),
        constraints="|".join(rules),
        profile="car",
        optimization="fastest",
        waysAttributes="urbain|nature|cpx_numero",
        timeUnit="second",
        distanceUnit="meter",
    )
    return fetch("https://data.geopf.fr/navigation/itineraire", params)


def cells(line):
    # Approx. 500 m grid, independent of direction or number of GPS vertices.
    return {(round(x * 146), round(y * 222)) for x, y in line}


def analyse(data, stops, origin, target, recent_cells):
    parts = data["portions"]
    coords = data["geometry"]["coordinates"]
    total = data["distance"]
    if (
        len(parts) != len(stops) + 1
        or len(coords) < 3
        or distance(coords[0], coords[-1]) > 0.1
        or distance(coords[0], TOWNS[origin]["xy"]) > 1
        or not 0.73 * target <= total / 1000 <= 1.32 * target
    ):
        return None
    urban = known = repeated = 0
    segments = set()
    roads = collections.Counter()
    visits = []
    elapsed = 0
    for i, part in enumerate(parts):
        elapsed += part["duration"] / 60
        for step in part["steps"]:
            a = step["attributes"]
            if a.get("nature", "").lower() in {
                "bac ou liaison maritime",
                "route empierrée",
                "chemin",
                "type autoroutier",
            }:
                return None
            if a.get("urbain") in ("t", "f", True, False):
                known += step["distance"]
                if a["urbain"] in ("t", True):
                    urban += step["distance"]
            if a.get("cpx_numero"):
                roads[a["cpx_numero"]] += step["distance"]
            pts = step["geometry"]["coordinates"]
            edge = tuple(sorted((tuple(pts[0]), tuple(pts[-1]))))
            if edge in segments:
                repeated += step["distance"]
            segments.add(edge)
        if i < len(stops):
            point = [float(v) for v in part["end"].split(",")]
            gap = distance(point, stops[i]["xy"])
            if gap > 1.3:
                return None
            minutes = stops[i]["minutes"] + 5 * round(gap * 5)
            visits.append(
                dict(
                    stops[i], road=point, gap=round(gap * 1000), minutes=minutes, at=round(elapsed)
                )
            )
            elapsed += minutes
    if known < 0.94 * total or repeated > 0.18 * total or not known:
        return None
    rural = round((1 - urban / known) * 100)
    grid = cells(coords)
    overlap = len(grid & recent_cells) / len(grid)
    penalty = abs(total / 1000 / target - 1) * 60 + repeated / total * 130 + overlap * 65 - rural
    highlight = max(visits, key=lambda p: (p["code"].startswith("p"), distance(p["xy"], coords[0])))
    # Both endpoints of the route must be within the same small area.
    return dict(
        id=uuid.uuid4().hex,
        origin=origin,
        title=highlight["title"],
        tier=target,
        town=TOWNS[origin]["name"],
        kind=highlight["kind"],
        visits=visits,
        km=round(total / 1000, 1),
        drive=round(data["duration"] / 60),
        total=round(elapsed),
        rural=rural,
        roads=[r for r, _ in roads.most_common(4)],
        line=coords,
        version=data.get("resourceVersion", ""),
        score=round(penalty, 2),
    )


def generate(origin, recent, progress=lambda n: None, rng=None):
    rng = rng or random.Random()
    home = TOWNS[origin]["xy"]
    old_places = {p["code"] for route in recent for p in route["visits"]}
    old_cells = set().union(*(cells(r["line"]) for r in recent))
    used = set()
    result = []
    failures = 0
    for t, target in enumerate(TARGETS):
        options = []
        for attempt, stops in enumerate(candidates(home, target, old_places, used, rng)):
            if attempt >= 5 or (
                len(options) >= 2 and (max(o["rural"] for o in options) >= 55 or len(options) >= 3)
            ):
                break
            try:
                raw = calculate(home, stops)
                failures = 0
                candidate = analyse(raw, stops, origin, target, old_cells)
                if (
                    candidate
                    and candidate["rural"] >= 45
                    and not any(abs(r["km"] - candidate["km"]) < 14 for r in result)
                ):
                    options.append(candidate)
            except (OSError, ValueError, TypeError, KeyError, IndexError) as err:
                print("IGN:", type(err).__name__, getattr(err, "code", ""), flush=True)
                failures += 1
                if failures >= 3:
                    break
            time.sleep(0.13)
        if options:
            best = min(options, key=lambda o: o["score"])
            result.append(best)
            used.update(p["code"] for p in best["visits"])
            old_cells.update(cells(best["line"]))
        progress(t + 1)
        if failures >= 3:
            break
    return result
