"""Estimate useful daylight windows at the start and successive stops."""

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from i18n import message
from routes import TOWNS, fetch

ZONE = ZoneInfo("Europe/Paris")
VARS = "temperature_2m,precipitation_probability,wind_speed_10m,weather_code,precipitation,wind_gusts_10m"


def now():
    return datetime.now(ZONE)


def forecast(routes):
    points = {}
    for route in routes:
        points[route["origin"]] = TOWNS[route["origin"]]["xy"]
        for p in route["visits"]:
            points[p["code"]] = p["xy"]
    if not points:
        return {}
    lons, lats = zip(*points.values(), strict=True)
    args = dict(
        latitude=",".join(map(str, lats)),
        longitude=",".join(map(str, lons)),
        hourly=VARS,
        daily="sunrise,sunset",
        timezone="Europe/Paris",
        forecast_days=7,
    )
    values = fetch("https://api.open-meteo.com/v1/forecast", args)
    if isinstance(values, dict):
        values = [values]
    result = {}
    for key, point in zip(points, values, strict=True):
        daily, hourly = point["daily"], point["hourly"]
        result[key] = dict(
            sun={
                d: [rise[-5:], fall[-5:]]
                for d, rise, fall in zip(
                    daily["time"], daily["sunrise"], daily["sunset"], strict=True
                )
            },
            hours={
                t: [hourly[v][i] for v in VARS.split(",")] for i, t in enumerate(hourly["time"])
            },
        )
    return result


def clock(m):
    return f"{m // 60:02d}:{m % 60:02d}"


def minute(s):
    h, m = map(int, s.split(":"))
    return h * 60 + m


def assess(samples, start, end, language="fr"):
    temps, rain, winds, codes, mm, gusts = zip(*samples, strict=True)
    wet = max(rain)
    wind = max(winds)
    peak = max(gusts)
    temp = sum(temps) / len(temps)
    code = max(codes)
    hazardous = code >= 95 or 66 <= code <= 77 or code in (85, 86) or min(temps) <= 0 or peak >= 65
    score = 100 - 0.55 * wet - 8 * max(mm) - 1.15 * max(wind - 12, 0) - 1.65 * abs(21 - temp)
    score -= max(0, peak - 35) * 0.8 + (0 if code <= 2 else 4 if code == 3 else 13)
    if hazardous:
        score = min(score, 5)
    elif max(mm) >= 0.5 or wet >= 55 or peak >= 50 or code >= 45:
        score = min(score, 42)
    elif min(temps) < 10 or wind > 25:
        score = (
            min(score, 73 if min(temps) >= 8 else 58 if min(temps) >= 4 else 42)
            - max(0, 8 - min(temps)) * 0.6
        )
    label = (
        "unsafe"
        if hazardous
        else "excellent"
        if score >= 80
        else "good"
        if score >= 60
        else "mixed"
        if score >= 45
        else "poor"
    )
    return dict(
        start=clock(start),
        end=clock(end),
        temp=round(temp),
        low=round(min(temps)),
        high=round(max(temps)),
        rain=round(wet),
        wind=round(wind),
        gust=round(peak),
        code=code,
        score=round(max(0, score)),
        label=message(label, language),
    )


def windows(route, data, current=None, pause_factor=1, language="fr"):
    current = current or now()
    origin = route["origin"]
    timeline = [(0, origin)]
    shift = 0
    for p in route["visits"]:
        at = p["at"] + shift
        length = round(p["minutes"] * pause_factor)
        timeline.extend([(at, p["code"]), (at + length, p["code"])])
        shift += length - p["minutes"]
    total = route["total"] + shift
    timeline.append((total, origin))
    if any(key not in data for _, key in timeline):
        return {}
    days = {}
    for n in range(7):
        day = (current.date() + timedelta(days=n)).isoformat()
        if any(day not in data[k]["sun"] for _, k in timeline):
            continue
        begin = max(480, max(minute(data[k]["sun"][day][0]) for _, k in timeline))
        if n == 0:
            begin = max(begin, current.hour * 60 + current.minute + 15)
        limit = min(minute(data[k]["sun"][day][1]) for _, k in timeline)
        options = []
        for start in range((begin + 29) // 30 * 30, limit - total + 1, 30):
            # Sample arrival and departure at every stop, plus the nearest
            # forecast location on each half hour of the journey.
            checks = set(timeline)
            for offset in range(0, total, 30):
                checks.add((offset, min(timeline, key=lambda pair: abs(pair[0] - offset))[1]))
            samples = [
                data[k]["hours"].get(day + "T" + clock(((start + t + 30) // 60) * 60))
                for t, k in sorted(checks)
            ]
            if all(v and None not in v for v in samples):
                options.append(assess(samples, start, start + total, language))
        if options:
            ranked = sorted(options, key=lambda w: (-w["score"], abs(minute(w["start"]) - 630)))
            best = dict(ranked[0])
            best["alternatives"] = []
            for alt in ranked[1:]:
                if all(
                    abs(minute(alt["start"]) - minute(x["start"])) >= 60
                    for x in [best] + best["alternatives"]
                ):
                    best["alternatives"].append(alt)
                    if len(best["alternatives"]) == 2:
                        break
            days[day] = best
    return days
