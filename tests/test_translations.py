"""Language options, weather, previously saved routes and translated GPX files."""

import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from xml.etree import ElementTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "roadster/app"))
import i18n
import routes
import server
import weather


class TranslationTests(unittest.TestCase):
    def test_options(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            self.assertEqual(i18n.default_language(folder), "fr")
            for value, expected in [
                ('{"language":"en"}', "en"),
                ('{"language":"fr"}', "fr"),
                ('{"language":"de"}', "fr"),
                ('{"language":null}', "fr"),
                ("{}", "fr"),
                ("[1]", "fr"),
                ("invalid", "fr"),
            ]:
                with self.subTest(value=value):
                    (folder / "options.json").write_text(value)
                    self.assertEqual(i18n.default_language(folder), expected)

    def test_request_language_is_independent_of_default(self):
        handler = object.__new__(server.Handler)
        with patch.object(server, "LANGUAGE", "en"):
            for query, expected in [("", "en"), ("?lang=fr", "fr"), ("?lang=it", "en")]:
                handler.path = "/api/state" + query
                self.assertEqual(handler.language(), expected)

    def test_every_stop_has_a_translation(self):
        places = routes.PLACES
        self.assertEqual(
            {p["code"] for p in places if p["code"].startswith("p")},
            set(i18n.ENGLISH["stops"]),
        )
        self.assertEqual({p["kind"] for p in places}, set(i18n.ENGLISH["kinds"]))
        for stop in places:
            with self.subTest(code=stop["code"]):
                route = dict(visits=[stop], kind=stop["kind"], title=stop["title"])
                en = i18n.localize_route(route, "en")
                visit = en["visits"][0]
                self.assertTrue(visit["tip"] and visit["title"])
                self.assertNotEqual(visit["tip"], stop["tip"])
                self.assertEqual(visit["title"], en["title"])
                self.assertEqual(visit["kind"], en["kind"])
                self.assertEqual(visit["xy"], stop["xy"])
                self.assertEqual(visit["town"], stop["town"])

    def test_old_favourite_and_gpx_keep_their_geometry(self):
        place = next(p for p in routes.PLACES if p["code"] == "p0")
        route = dict(
            id="f" * 32,
            title=place["title"],
            kind=place["kind"],
            visits=[dict(place, road=place["xy"])],
            line=[[1, 48], place["xy"], [1, 48]],
        )
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            planner = server.Planner(folder)
            planner.state["routes"] = [route]
            planner.mark(route["id"], "liked")
            planner.mark(route["id"], "done")
            original = planner.path.read_bytes()
            planner = server.Planner(folder)
            en = planner.view("en")
            fr = planner.view("fr")
            self.assertEqual(en["archive"][0]["title"], "Breteuil Castle")
            self.assertEqual(fr["archive"][0]["title"], "Château de Breteuil")
            self.assertEqual(en["routes"][0]["kind"], "Heritage")
            self.assertEqual(fr["routes"][0]["kind"], "Patrimoine")
            self.assertEqual(en["liked"], fr["liked"])
            self.assertEqual(en["done"], fr["done"])
            self.assertEqual(planner.path.read_bytes(), original)
            saved = planner.all_routes()[route["id"]]
            self.assertEqual(saved, route)
            for lang in ("fr", "en"):
                local = i18n.localize_route(saved, lang)
                xml = ElementTree.fromstring(server.as_gpx(local))
                self.assertEqual(xml.find(".//{*}wpt/{*}name").text, local["title"])
                self.assertEqual(xml.find(".//{*}trk/{*}name").text, local["title"])
                self.assertEqual(
                    [[float(p.get("lon")), float(p.get("lat"))] for p in xml.findall(".//{*}trkpt")],
                    route["line"],
                )

    def test_status_errors_and_weather(self):
        with tempfile.TemporaryDirectory() as tmp:
            planner = server.Planner(Path(tmp))
            planner.progress(2)
            planner.error = "no_weather"
            self.assertEqual(planner.view("en")["status"], "Comparing routes · 2/3")
            self.assertEqual(planner.view("fr")["status"], "Comparaison des boucles · 2/3")
            self.assertIn("Forecasts", planner.view("en")["error"])
            self.assertIn("Prévisions", planner.view("fr")["error"])
        for code, fr, en in [(95, "Déconseillé", "Not recommended"), (0, "Très favorable", "Excellent")]:
            samples = [[21, 0, 5, code, 0, 12]]
            self.assertEqual(weather.assess(samples, 480, 600, "en")["label"], en)
            self.assertEqual(weather.assess(samples, 480, 600, "fr")["label"], fr)


if __name__ == "__main__":
    unittest.main()
