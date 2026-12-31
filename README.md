# Roadster

Plan scenic drives in and around the Yvelines, France, from Home Assistant OS. Choose a town to see up to three loops with stops, seven days of forecasts and GPX downloads. Roadster favours quieter country roads and varies the routes each week.

## Install

[![Add Roadster to Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FNyzeix%2FRoadster)

1. Use the button above, or go to **Settings → Apps → Install app → ⋮ → Repositories** and add `https://github.com/Nyzeix/Roadster`.
2. Find **Roadster** and select **Install**. Home Assistant downloads the ARM64 or AMD64 image automatically.
3. Before starting, open **Configuration**. Set **Default language** to `en` for English or keep `fr` for French. Save, then select **Start → Open web UI**.
4. Select **FR** or **EN** to switch instantly in this browser. Choose **Start point**, pick a town and select **Find routes**.

Internet access is required. No account, API key or calendar is needed. If you installed an earlier local copy, back it up first. The repository version uses separate storage.

[User guide](roadster/DOCS.md) · [Changes](roadster/CHANGELOG.md) · [Sources](docs/sources.md) · [Report an issue](https://github.com/Nyzeix/Roadster/issues)

## Development

Use Python 3.12 or 3.13 with time zone data. Run from the repository root and open [localhost](http://127.0.0.1:8767/). Keep development mode on loopback. Home Assistant uses Ingress.

```sh
ROADSTER_LOCAL=1 ROADSTER_DATA=.local ROADSTER_PORT=8767 python3 roadster/app/server.py
```

To test an English installation, put `{"language":"en"}` in `.local/options.json` before starting.

```sh
python3 -m unittest discover -s tests -v
node --check roadster/app/web/app.js
node tests/translations.cjs
node tests/basemap.cjs
docker build -t roadster:local roadster
```

## Releases

Bump `VERSION` and push to `main`. [GitHub Actions](https://github.com/Nyzeix/Roadster/actions/workflows/publish.yml) tests both architectures, publishes the version and `latest` to [GHCR](https://github.com/Nyzeix/Roadster/pkgs/container/roadster), then verifies anonymous downloads before updating the version in `roadster/config.yaml`. Pull requests only run checks.
