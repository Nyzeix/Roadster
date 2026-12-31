# Roadster

## Set up

[Install Roadster](https://github.com/Nyzeix/Roadster#install). Under **Configuration**, set `language` to `en` for English or keep `fr` for French. Save, start Roadster and open the web UI.

```yaml
language: en
```

**FR** and **EN** switch languages instantly in this browser. To change the shared default, save the new setting in Home Assistant, restart Roadster and reload the page.

## Plan a drive

1. Select **Start point**, pick a town and tap **Find routes**. Allow up to a minute. Loops start and end near the town hall.
2. Pick a day. The banner shows the best time across all routes. Open a route for alternative departures and stop times.
3. Tap the heart to save a route in **My trips** or **Mark as completed** to record a drive. **GPX track** preserves the route and waypoints. Google Maps may choose different roads.

## What to expect

- **Routes** cover 305 towns and 98 stops in and around the Yvelines, France. Roadster suggests loops of about 65, 115 and 180 km. Each week or when you select **New routes**, it favours less familiar roads and avoids motorways. IGN road data determines the rural percentage. Times exclude traffic.
- **Stops** are suggestions. Dotted lines show straight-line distances from the road. Check parking, opening hours and access.
- **Forecasts** cover daylight hours from 08:00 Paris time. Temperature is an average. Rain probability and wind speed are peak values. Forecasts refresh on use after 90 minutes and expire after three hours. Check local warnings before leaving.

## Data and help

Users share the start point, favourites and history. Back up Roadster in Home Assistant before updating or uninstalling. Trip data lives in `/data/roadster.json.gz`.

IGN and Open-Meteo receive place coordinates. Your browser requests visible map tiles from Plan IGN without sending cookies or the Home Assistant Ingress path. Google receives waypoints when you open its links. See [sources and licences](https://github.com/Nyzeix/Roadster/blob/main/docs/sources.md).

Roadster automatically retries missing map tiles once, skipping the browser cache. If **Map unavailable** appears, select it to retry only the missing tiles. The route and stops stay visible.

Missing results? Check internet access and try **New routes**. Saved tracks remain available during forecast outages. Check the app log before [reporting a problem](https://github.com/Nyzeix/Roadster/issues). Omit personal locations and credentials.
