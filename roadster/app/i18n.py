"""Translate responses without changing the route data saved on disk."""

import json
from pathlib import Path

LANGUAGES = ("fr", "en")
ENGLISH = json.loads(Path(__file__).with_name("places.en.json").read_text(encoding="utf-8"))

MESSAGES = {
    "search": ("Recherche des petites routes…", "Looking for scenic roads…"),
    "refresh": ("Actualisation de la météo…", "Updating the forecast…"),
    "compare": ("Comparaison des boucles · {n}/3", "Comparing routes · {n}/3"),
    "forecast": ("Météo des étapes…", "Checking the weather at each stop…"),
    "partial": (
        "Certaines distances n’ont pas donné de boucle satisfaisante. Relance la recherche pour réessayer.",
        "We couldn’t find a suitable route for every distance. Try searching again.",
    ),
    "no_weather": (
        "Prévisions indisponibles. Les parcours restent consultables.",
        "Forecasts are unavailable. You can still view your routes.",
    ),
    "failed": (
        "Impossible de calculer les boucles. Réessaie dans un instant.",
        "Couldn’t calculate the routes. Try again in a moment.",
    ),
    "retained": (
        "Impossible de renouveler les boucles. La dernière sélection est conservée. Réessaie dans un instant.",
        "Couldn’t find new routes. Your previous routes are still here. Try again in a moment.",
    ),
    "busy": (
        "Calcul en cours ou trop récent. Réessaie dans quelques secondes.",
        "A search is running or just finished. Try again in a few seconds.",
    ),
    "invalid": ("Requête invalide.", "Invalid request."),
    "missing": ("Cette boucle n’est plus disponible.", "This route is no longer available."),
    "denied": ("Accès refusé.", "Access denied."),
    "ready": ("Roadster prêt", "Roadster is ready"),
    "weather_log": ("Météo", "Weather"),
    "routing_log": ("Calcul des boucles", "Route calculation"),
    "unsafe": ("Déconseillé", "Not recommended"),
    "excellent": ("Très favorable", "Excellent"),
    "good": ("Favorable", "Good"),
    "mixed": ("Mitigé", "Mixed"),
    "poor": ("Peu favorable", "Poor"),
}


def message(key, language, **values):
    if not key:
        return ""
    return MESSAGES[key][LANGUAGES.index(language)].format(**values)


def default_language(folder):
    """Supervisor writes options.json before starting the application."""
    try:
        options = json.loads((folder / "options.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return "fr"
    value = options.get("language") if isinstance(options, dict) else None
    return value if value in LANGUAGES else "fr"


def localize_route(route, language):
    # v1.0 routes and archives store French strings. Codes and coordinates are stable.
    if language == "fr":
        return route
    translated = dict(route, visits=[], kind=ENGLISH["kinds"].get(route["kind"], route["kind"]))
    for stop in route["visits"]:
        code = stop["code"]
        copy = dict(stop, kind=ENGLISH["kinds"].get(stop["kind"], stop["kind"]))
        if code.startswith("c"):
            copy["tip"] = ENGLISH["villageTip"]
        elif code in ENGLISH["stops"]:
            copy.update(ENGLISH["stops"][code])
        if stop["title"] == route["title"]:
            translated["title"] = copy["title"]
        translated["visits"].append(copy)
    return translated
