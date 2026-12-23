#!/usr/bin/env bash
# Resolve the actual published Core distribution for every lab run.
set -euo pipefail
python="${HA_PYTHON:-.ha-venv/bin/python}"
# pip skips prereleases by default. Upgrade even when reusing the local venv.
"$python" -m pip install --upgrade homeassistant
"$python" - <<'PY'
import ast
import importlib.metadata as md
import json
import subprocess
import sys
from pathlib import Path

import yaml
from packaging.requirements import Requirement
from packaging.utils import canonicalize_name
from packaging.version import Version

core = md.distribution("homeassistant")
if Version(core.version).is_prerelease:
    raise SystemExit(f"Expected stable Home Assistant, got {core.version}")
components = Path(core.locate_file("homeassistant/components"))
# HA Core can import service-domain modules before their integrations are
# set up. Install the matching manifest requirements before first boot,
# including all demo platforms and their dependency graph. Never reuse
# old dependency versions.

manifests = {
    p.parent.name: json.loads(p.read_text())
    for p in components.glob("*/manifest.json")
}
roots = set()
for filename in ("configuration.yaml", "domain-audit.yaml"):
    roots.update(yaml.safe_load((Path("tests/ha") / filename).read_text()))
lab = Path("tests/ha/custom_components/native_info_lab/manifest.json")
roots.update(json.loads(lab.read_text())["dependencies"])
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
# Include dependencies from the lab dependency list when Core
# still ships a matching constraint. This covers implicit imports not
# represented by manifest dependency edges without using stale pins.
constraints = Path(core.locate_file("homeassistant/package_constraints.txt"))
extras = {
    canonicalize_name(Requirement(line).name)
    for line in Path("tests/ha/lab-dependencies.txt").read_text().splitlines()
    if line.strip() and not line.startswith("#")
}
if constraints.exists():
    for line in constraints.read_text().splitlines():
        if not line.strip() or line.startswith("#") or line.startswith("-"):
            continue
        try:
            req = Requirement(line.split(" #", 1)[0].strip())
        except ValueError:
            continue
        if canonicalize_name(req.name) in extras:
            requirements.add(str(req))
print("Lab manifest requirements:", ", ".join(sorted(requirements)), flush=True)
subprocess.check_call([sys.executable, "-m", "pip", "install", *sorted(requirements)])
print("Core", core.version, "frontend", md.version("home-assistant-frontend"), flush=True)
PY

# Compare the lab inventory to the installed release, including entities
# owned directly by integrations outside the generated platform list.
"$python" - <<'PY'
import ast
import json
from pathlib import Path
from homeassistant import components
from homeassistant.components.sensor.const import NON_NUMERIC_DEVICE_CLASSES, SensorDeviceClass
from homeassistant.generated.entity_platforms import EntityPlatforms

tested = set(json.loads(Path("tests/ha/audited-domains.json").read_text()))
discovered = set(EntityPlatforms)
for manifest in Path(components.__file__).parent.glob("*/manifest.json"):
    config = json.loads(manifest.read_text())
    domain = config["domain"]
    if domain in tested or domain in discovered:
        continue
    if config.get("integration_type") == "entity":
        discovered.add(domain)
        continue
    for name in ("__init__.py", "entity.py"):
        file = manifest.with_name(name)
        if not file.exists() or "EntityComponent" not in (source := file.read_text()):
            continue
        for node in ast.walk(ast.parse(source)):
            if not isinstance(node, ast.Call):
                continue
            func = node.func.value if isinstance(node.func, ast.Subscript) else node.func
            if isinstance(func, ast.Name) and func.id == "EntityComponent":
                discovered.add(domain)
                break
if missing := sorted(discovered - tested):
    raise SystemExit(f"Review additional Home Assistant entity domains: {missing}")
numeric = sorted(set(SensorDeviceClass) - NON_NUMERIC_DEVICE_CLASSES)
if numeric != json.loads(Path("src/numeric-sensor-classes.json").read_text()):
    raise SystemExit("Check sensor classes against Home Assistant's Activity rules: " + json.dumps(numeric))
PY
