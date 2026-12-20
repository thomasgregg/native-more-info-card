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
import ast
import importlib.metadata as md
import json
import os
import subprocess
import sys
from pathlib import Path

core = md.distribution("homeassistant")
components = Path(core.locate_file("homeassistant/components"))
# HA Core can import service-domain modules before their integrations are
# set up. Install the matching manifest requirements before first boot,
# including all demo platforms and their dependency graph. Never reuse
# the baseline versions from requirements.txt.
import yaml
from packaging.requirements import Requirement
from packaging.utils import canonicalize_name
from packaging.version import Version

manifests = {
    p.parent.name: json.loads(p.read_text())
    for p in components.glob("*/manifest.json")
}
roots = set()
for filename in ("configuration.yaml", "domain-audit.yaml"):
    roots.update(yaml.safe_load((Path("tests/ha") / filename).read_text()))
roots.update(p.stem for p in (components / "demo").glob("*.py"))
# Some modules are imported by Core's service/configuration helpers before
# the normal integration dependency installer runs.
roots.update(("assist_pipeline", "assist_satellite", "ffmpeg", "hassio",
              "infrared", "radio_frequency", "camera", "conversation", "tts", "stt"))
requirements = set()
seen = set()
while roots:
    domain = roots.pop()
    if domain in seen or domain not in manifests:
        continue
    seen.add(domain)
    manifest = manifests[domain]
    requirements.update(manifest.get("requirements", ()))
    roots.update(manifest.get("dependencies", ()))
# The native user onboarding flow uses the TOTP module, whose requirements
# are declared in Python instead of an integration manifest.
totp = Path(core.locate_file("homeassistant/auth/mfa_modules/totp.py"))
if totp.exists():
    for node in ast.parse(totp.read_text()).body:
        if isinstance(node, ast.Assign) and any(
            isinstance(t, ast.Name) and t.id == "REQUIREMENTS" for t in node.targets
        ):
            requirements.update(ast.literal_eval(node.value))
            break
# Include dependencies from the established lab requirements when Core
# still ships a matching constraint. This covers implicit imports not
# represented by manifest dependency edges without using stale pins.
constraints = Path(core.locate_file("homeassistant/package_constraints.txt"))
baseline = {
    canonicalize_name(Requirement(line).name)
    for line in Path("tests/ha/requirements.txt").read_text().splitlines()
    if line.strip() and not line.startswith("#")
} - {"homeassistant", "home-assistant-frontend"}
if constraints.exists():
    for line in constraints.read_text().splitlines():
        if not line.strip() or line.startswith("#") or line.startswith("-"):
            continue
        try:
            req = Requirement(line.split(" #", 1)[0].strip())
        except ValueError:
            continue
        if canonicalize_name(req.name) in baseline:
            requirements.add(str(req))
print("Lab manifest requirements:", ", ".join(sorted(requirements)), flush=True)
subprocess.check_call([sys.executable, "-m", "pip", "install", *sorted(requirements)])
print("Core", core.version, "frontend", md.version("home-assistant-frontend"), flush=True)
if os.environ["HA_CHANNEL"] != "stable":
    if not Version(core.version).is_prerelease:
        print("No newer published prerelease resolved for this Python version.", flush=True)
PY
