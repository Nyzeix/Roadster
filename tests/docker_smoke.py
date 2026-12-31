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
def serve(local=False):
    with TemporaryDirectory() as folder:
        env = dict(os.environ, ROADSTER_DATA=folder)
        if local:
            env["ROADSTER_LOCAL"] = "1"
        with subprocess.Popen([sys.executable, "server.py"], env=env) as process:
            try:
                for _ in range(100):
                    if process.poll() is not None:
                        raise RuntimeError("Le serveur a quitté au démarrage.")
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
                    raise TimeoutError("Le serveur ne répond pas.")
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
        raise AssertionError("Accès direct possible sans Ingress.")

with serve(local=True):
    assert b"Roadster" in get("/")
    assert get("/app.js") and get("/style.css")
    assert get("/route.webp")[8:12] == b"WEBP"
    state = json.loads(get("/api/state"))
    assert not any(state[key] for key in ("origin", "routes", "archive", "liked", "done"))
    assert len(state["days"]) == 7
    assert len(json.loads(get("/api/towns"))) > 0
print("Ingress, interface, catalogue et première ouverture vérifiés.")
