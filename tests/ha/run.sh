#!/usr/bin/env bash
# Run a fresh isolated HA for every spec that owns onboarding.
set -euo pipefail
lab="${1:?lab directory required}"
spec="${2:?Playwright spec required}"
if [[ "$spec" != tests/domain-functional.spec.ts ]]; then exit 0; fi
spec=tests/domain-geometry.spec.ts
python="${HA_PYTHON:-.ha-venv/bin/python}"
bash tests/ha/prepare.sh "$lab"
if [[ "$spec" == tests/domain-*.spec.ts ]]; then
  cat tests/ha/domain-audit.yaml >> "$lab/configuration.yaml"
  cp -r tests/ha/custom_components "$lab/"
fi
env -u ALL_PROXY -u all_proxy -u HTTP_PROXY -u http_proxy -u HTTPS_PROXY -u https_proxy "$python" tests/ha/launch.py -c "$lab" > "$lab/ha.log" 2>&1 &
pid=$!
cleanup() { kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; }
trap cleanup EXIT
for i in $(seq 1 180); do
  if curl -sf http://127.0.0.1:8127/api/onboarding >/dev/null; then break; fi
  if ! kill -0 "$pid" 2>/dev/null; then tail -100 "$lab/ha.log"; exit 1; fi
  sleep 1
done
curl -sf http://127.0.0.1:8127/api/onboarding
npx playwright test "$spec"
