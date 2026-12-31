"""Offline regression tests. No network or Home Assistant access required."""

import json
import random
import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import patch
from xml.etree import ElementTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "roadster/app"))
import routes
import server
import weather

ORIGIN = next(k for k, town in routes.TOWNS.items() if town["name"] == "Montfort-l'Amaury")
HOME = routes.TOWNS[ORIGIN]["xy"]
END = [HOME[0] + 0.1, HOME[1] + 0.1]
POINT = dict(
    code="example", title="Jardins & étangs", kind="Nature", minutes=25, town="Village", xy=END
)


def leg(x, y, length, urban):
    return {
        "distance": length,
        "duration": 2400,
        "end": routes.coord(y),
        "steps": [
            {
                "attributes": {"urbain": urban, "nature": "Route à 1 chaussée", "cpx_numero": "D1"},
                "distance": length,
                "geometry": {"coordinates": [x, y]},
            }
        ],
    }


def result():
    return {
        "geometry": {"coordinates": [HOME, END, HOME]},
        "distance": 65000,
        "duration": 4800,
        "portions": [leg(HOME, END, 45500, "f"), leg(END, [HOME[0] + 0.0001, HOME[1]], 19500, "t")],
    }


def example():
    return routes.analyse(result(), [POINT], ORIGIN, 65, set())


class Roads(unittest.TestCase):
    def test_round_trip(self):
        r = example()
        self.assertEqual((r["total"], r["drive"], r["rural"]), (105, 80, 70))
        self.assertEqual(r["visits"][0]["at"], 40)
        self.assertEqual(r["roads"], ["D1"])

    def test_invalid_road_or_distance(self):
        for kind in ("Type autoroutier", "Route empierrée", "Chemin", "Bac ou liaison maritime"):
            d = result()
            d["portions"][0]["steps"][0]["attributes"]["nature"] = kind
            self.assertIsNone(routes.analyse(d, [POINT], ORIGIN, 65, set()))
        d = result()
        d["geometry"]["coordinates"][-1] = END
        self.assertIsNone(routes.analyse(d, [POINT], ORIGIN, 65, set()))
        self.assertIsNone(routes.analyse(result(), [POINT], ORIGIN, 180, set()))

    def test_duplicate_road(self):
        d = result()
        d["portions"][1] = leg(END, HOME, 19500, "t")
        self.assertIsNone(routes.analyse(d, [POINT], ORIGIN, 65, set()))

    def test_penalty_for_recent_roads(self):
        self.assertGreater(
            routes.analyse(result(), [POINT], ORIGIN, 65, routes.cells([HOME, END]))["score"],
            example()["score"],
        )

    def test_choices(self):
        self.assertEqual(len({p["code"] for p in routes.PLACES}), len(routes.PLACES))
        options = routes.candidates(HOME, 65, set(), set(), random.Random(1))
        first = next(options)
        self.assertTrue(any(p["code"].startswith("p") for p in first))
        self.assertFalse({p["code"] for p in first} & {p["code"] for p in next(options)})

    def test_ign(self):
        with patch.object(routes, "fetch", return_value={}) as fetch:
            routes.calculate(HOME, [POINT])
            params = fetch.call_args.args[1]
        self.assertEqual(params["start"], params["end"])
        values = {json.loads(x)["value"] for x in params["constraints"].split("|")}
        self.assertEqual(values, {"autoroute", "route_empierree", "type_autoroutier"})

    def test_gpx(self):
        root = ElementTree.fromstring(server.as_gpx(example()))
        self.assertEqual(root.find(".//{*}wpt/{*}name").text, POINT["title"])
        points = root.findall(".//{*}trkpt")
        self.assertEqual(len(points), 3)
        self.assertEqual(points[0].attrib, points[-1].attrib)


class Forecast(unittest.TestCase):
    def setUp(self):
        self.day = "2026-07-14"
        self.now = datetime.fromisoformat(self.day + "T09:05:00+02:00")
        self.data = {
            k: dict(
                sun={self.day: ["06:00", "18:10"]},
                hours={self.day + f"T{h:02d}:00": [22, 5, 8, 1, 0, 20] for h in range(24)},
            )
            for k in (ORIGIN, POINT["code"])
        }

    def test_daylight_stops_and_past(self):
        r = weather.windows(example(), self.data, self.now)[self.day]
        for w in [r] + r["alternatives"]:
            self.assertGreaterEqual(w["start"], "09:30")
            self.assertLessEqual(w["end"], "18:10")
            self.assertEqual(weather.minute(w["end"]) - weather.minute(w["start"]), 105)
        self.assertFalse(weather.windows(example(), self.data, self.now.replace(hour=17)))

    def test_hazard_at_stop(self):
        for obs in self.data[POINT["code"]]["hours"].values():
            obs[3] = 95
        self.assertEqual(
            weather.windows(example(), self.data, self.now)[self.day]["label"], "Déconseillé"
        )

    def test_missing_data(self):
        self.assertEqual(weather.windows(example(), {}, self.now), {})
        for obs in self.data[ORIGIN]["hours"].values():
            obs[1] = None
        self.assertEqual(weather.windows(example(), self.data, self.now), {})


class Storage(unittest.TestCase):
    def test_archive_survives_change_and_restart(self):
        with tempfile.TemporaryDirectory() as tmp:
            planner = server.Planner(Path(tmp))
            r = example()
            planner.state["routes"] = [r]
            planner.mark(r["id"], "liked")
            planner.mark(r["id"], "done")
            planner.state["routes"] = []
            planner.mark(r["id"], "liked")
            restarted = server.Planner(Path(tmp))
            self.assertIn(r["id"], restarted.state["done"])
            self.assertNotIn(r["id"], restarted.state["liked"])
            self.assertEqual(restarted.all_routes()[r["id"]]["line"], r["line"])

    def test_outage_retains_routes(self):
        with tempfile.TemporaryDirectory() as tmp:
            planner = server.Planner(Path(tmp))
            r = example()
            planner.state["routes"] = [r]
            with patch.object(server, "generate", return_value=[]):
                planner.worker(ORIGIN, True, "test")
            self.assertTrue(planner.error)
            self.assertEqual(planner.state["routes"], [r])
            self.assertEqual(planner.status, "")

    def test_ingress(self):
        h = object.__new__(server.Handler)
        with patch.object(server, "LOCAL", False):
            h.client_address = ("127.0.0.1", 8888)
            self.assertFalse(h.allowed())
            h.client_address = ("172.30.32.2", 8888)
            self.assertTrue(h.allowed())


if __name__ == "__main__":
    unittest.main()
