#!/usr/bin/env bash
# Run a fresh isolated HA for every spec that owns onboarding.
set -euo pipefail
lab="${1:?lab directory required}"
spec="${2:?Playwright spec required}"
python="${HA_PYTHON:-.ha-venv/bin/python}"
if [[ "$spec" == tests/ha.spec.ts ]]; then
  (
    set -euo pipefail
    cd "$(mktemp -d)"
    git init -q
    git fetch --depth 1 https://github.com/home-assistant/core.git 36cdf36d32d4232e32e829d798b05de45b7a94a1
    git checkout -q FETCH_HEAD
    python -m pip install uv
    uv venv .venv --python 3.14
    source .venv/bin/activate
    if ! script/setup > ../setup-"$".log 2>&1; then
      tail -25 ../setup-"$".log
      uv pip install -e . -e packages/hassfest -e packages/pytest-homeassistant -r requirements_test.txt --config-settings editable_mode=compat
      python -m script.translations develop --all
    fi
    git apply --include='tests/*' - <<'PATCH'
--- a/homeassistant/components/logbook/websocket_api.py
+++ b/homeassistant/components/logbook/websocket_api.py
@@ -67,6 +67,7 @@
     that will all be filtered away because they have UOMs or
     state_class.
     """
+    connection.subscriptions[msg_id] = async_noop
     connection.send_result(msg_id)
     stream_end_time = end_time or dt_util.utcnow()
     empty_stream_message = _generate_stream_message([], start_time, stream_end_time)
--- a/tests/components/logbook/test_websocket_api.py
+++ b/tests/components/logbook/test_websocket_api.py
@@ -2784,6 +2784,14 @@
     assert msg["type"] == "event"
     assert msg["event"]["events"] == []
 
+    await websocket_client.send_json(
+        {"id": 8, "type": "unsubscribe_events", "subscription": 7}
+    )
+    msg = await asyncio.wait_for(websocket_client.receive_json(), 2)
+    assert msg["id"] == 8
+    assert msg["type"] == TYPE_RESULT
+    assert msg["success"]
+
     await websocket_client.close()
     await hass.async_block_till_done()
 
PATCH
    file=tests/components/logbook/test_websocket_api.py
    if uv run --no-sync pytest -q "$file::test_subscribe_all_entities_are_continuous" > before.log 2>&1; then
      cat before.log
      exit 1
    fi
    tail -45 before.log
    grep -F 'assert msg["success"]' before.log
    git apply --include='homeassistant/*' - <<'PATCH'
--- a/homeassistant/components/logbook/websocket_api.py
+++ b/homeassistant/components/logbook/websocket_api.py
@@ -67,6 +67,7 @@
     that will all be filtered away because they have UOMs or
     state_class.
     """
+    connection.subscriptions[msg_id] = async_noop
     connection.send_result(msg_id)
     stream_end_time = end_time or dt_util.utcnow()
     empty_stream_message = _generate_stream_message([], start_time, stream_end_time)
--- a/tests/components/logbook/test_websocket_api.py
+++ b/tests/components/logbook/test_websocket_api.py
@@ -2784,6 +2784,14 @@
     assert msg["type"] == "event"
     assert msg["event"]["events"] == []
 
+    await websocket_client.send_json(
+        {"id": 8, "type": "unsubscribe_events", "subscription": 7}
+    )
+    msg = await asyncio.wait_for(websocket_client.receive_json(), 2)
+    assert msg["id"] == 8
+    assert msg["type"] == TYPE_RESULT
+    assert msg["success"]
+
     await websocket_client.close()
     await hass.async_block_till_done()
 
PATCH
    git diff --check
    git diff --stat -- "$file" homeassistant/components/logbook/websocket_api.py
    uv run --no-sync ruff format --check "$file" homeassistant/components/logbook/websocket_api.py
    uv run --no-sync ruff check "$file" homeassistant/components/logbook/websocket_api.py
    uv run --no-sync pytest -q "$file"
  )
fi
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
