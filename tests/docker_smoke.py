"""Run inside each release image with networking disabled (loopback only)."""

import json
import os
import subprocess
import sys
import time
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


def get(path):
    with urlopen(f"http://127.0.0.1:8099{path}", timeout=3) as response:
        return response.read()


@contextmanager
def serve(local=False, language=None):
    with TemporaryDirectory() as folder:
        env = dict(os.environ, ROADSTER_DATA=folder)
        if language:
            (Path(folder) / "options.json").write_text(json.dumps({"language": language}))
        if local:
            env["ROADSTER_LOCAL"] = "1"
        with subprocess.Popen([sys.executable, "server.py"], env=env) as process:
            try:
                for _ in range(100):
                    if process.poll() is not None:
                        raise RuntimeError("Server exited at startup.")
                    try:
                        get("/")
                    except HTTPError as error:
                        if local or error.code != 403:
                            raise
                    except URLError:
                        time.sleep(0.1)
                        continue
                    break
                else:
                    raise TimeoutError("Server did not respond.")
                yield
            finally:
                process.terminate()


assert not Path("default.json").exists()
with serve():
    try:
        get("/api/state")
    except HTTPError as error:
        assert error.code == 403
    else:
        raise AssertionError("Direct access is possible without Ingress.")

with serve(local=True):
    assert b'<html lang="fr">' in get("/") and b"Roadster" in get("/")
    assert get("/app.js") and get("/style.css") and get("/strings.js")
    with urlopen("http://127.0.0.1:8099/", timeout=3) as response:
        assert b'src="basemap.js"' in response.read()
        csp = response.headers["Content-Security-Policy"]
        assert "connect-src 'self' https://data.geopf.fr/wmts;" in csp
        assert "img-src 'self' data: blob:;" in csp
    assert b"GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2" in get("/basemap.js")
    assert get("/route.webp")[8:12] == b"WEBP"
    state = json.loads(get("/api/state"))
    assert not any(state[key] for key in ("origin", "routes", "archive", "liked", "done"))
    assert len(state["days"]) == 7
    assert len(json.loads(get("/api/towns"))) > 0

with serve(local=True, language="en"):
    assert b'<html lang="en">' in get("/")
    for suffix, expected in [("", "This route"), ("?lang=fr", "Cette boucle")]:
        try:
            get("/api/route/missing" + suffix)
        except HTTPError as error:
            assert error.code == 404 and json.load(error)["error"].startswith(expected)
        else:
            raise AssertionError("Expected a localised error for a missing route.")
print("Ingress, languages, UI, catalogue and first launch verified.")
