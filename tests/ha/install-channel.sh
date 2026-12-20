#!/usr/bin/env bash
# Resolve the actual published Core distribution for a scheduled check.
# Do not mix the minimum baseline's frontend pin with a newer Core.
set -euo pipefail
python="${HA_PYTHON:-.ha-venv/bin/python}"
case "${HA_CHANNEL:?HA_CHANNEL required}" in
  stable) "$python" -m pip install homeassistant ;;
  prerelease) "$python" -m pip install --pre homeassistant ;;
  *) echo "Unknown HA_CHANNEL" >&2; exit 1 ;;
esac
"$python" - <<'PY'
import importlib.metadata as md
import json
import subprocess
import sys
from pathlib import Path

core = md.distribution("homeassistant")
components = Path(core.locate_file("homeassistant/components"))
frontend = json.loads((components / "frontend/manifest.json").read_text())
requirements = frontend["requirements"]
subprocess.check_call([sys.executable, "-m", "pip", "install", *requirements])
print("Core", core.version, "frontend", md.version("home-assistant-frontend"), flush=True)
if not __import__("os").environ["HA_CHANNEL"] == "stable":
    from packaging.version import Version
    if not Version(core.version).is_prerelease:
        print("No newer published prerelease resolved for this Python version.", flush=True)
PY
# Home Assistant installs its selected integrations' own dependencies
# at startup; never reuse older pinned integration packages here.
