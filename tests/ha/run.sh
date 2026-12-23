#!/usr/bin/env bash
# Run a fresh isolated HA for every spec that owns onboarding.
set -euo pipefail
lab="${1:?lab directory required}"
spec="${2:?Playwright spec required}"
python="${HA_PYTHON:-.ha-venv/bin/python}"
if [[ "$spec" == tests/ha.spec.ts ]]; then
  cat > tests/domain-native-close.spec.ts <<'TEST'
import { test, expect } from "@playwright/test";
const origin="http://127.0.0.1:8127";
const clientId=origin+"/";
test("native More Info logbook teardown",async({page,request})=>{
  test.setTimeout(330000);
  const user=await request.post(origin+"/api/onboarding/users",{data:{name:"Domain Audit Lab",username:"native_info_lab",password:"isolated-test-only-password",client_id:clientId,language:"en"}});
  expect(user.ok()).toBeTruthy();
  const token=await request.post(origin+"/auth/token",{form:{grant_type:"authorization_code",code:(await user.json()).auth_code,client_id:clientId}});
  expect(token.ok()).toBeTruthy();
  const data=await token.json();
  const auth={...data,hassUrl:origin,clientId,expires:Date.now()+data.expires_in*1000};

  await page.addInitScript(tokens=>localStorage.setItem("hassTokens",JSON.stringify(tokens)),auth);
  const streams = new Map(), pending = new Map(), results:any[]=[];
  page.on("pageerror", e=>console.log("page error",e.message));
  page.on("websocket",ws=>{
    ws.on("framesent",({payload})=>{
      const m=JSON.parse(String(payload));
      if(m.type==="logbook/event_stream"){
        console.log("SUBSCRIBE",m.id,m.entity_ids);
        streams.set(m.id,{entity:m.entity_ids?.[0],sub:m.id});
      }
      if(m.type==="unsubscribe_events" && streams.has(m.subscription))pending.set(m.id,streams.get(m.subscription));
    });
    ws.on("framereceived",({payload})=>{
      for(const m of [JSON.parse(String(payload))].flat()){
        if(streams.has(m.id)){
          if(m.type==="event") streams.get(m.id).received=m.event.events?.length;
          if(m.type==="result") streams.get(m.id).accepted=m.success;
        }
        if(m.type==="result" && pending.has(m.id)){
          const result={...pending.get(m.id),success:m.success,error:m.error};
          results.push(result); console.log("NATIVE CLOSE",process.env.MODE,JSON.stringify(result));
        }
      }
    });
  });
  await page.goto(origin+"/native-info-lab/lab");
  const tile=page.locator("hui-tile-card").first();
  await expect(tile).toBeVisible({timeout:30000});
  expect(await page.evaluate(()=>!!customElements.get("native-more-info-card"))).toBe(false);
  for (const entity of ["image.audit_image","input_boolean.garage_open","image.audit_image"]) {
    const n=results.length;
    await tile.evaluate((el,id)=>el.dispatchEvent(new CustomEvent("hass-more-info",{detail:{entityId:id},bubbles:true,composed:true})),entity);
    const dialog=page.locator("ha-more-info-dialog");
    await expect(dialog.locator("ha-more-info-info")).toBeVisible();
    await expect(dialog.locator("ha-more-info-info")).toHaveJSProperty("entityId",entity);
    const buttons=dialog.locator('ha-icon-button[slot="headerActionItems"]');
    const labels=await buttons.evaluateAll(els=>els.map((el:any)=>el.label));
    console.log("NATIVE HEADER",entity,labels);
    const history=labels.findIndex(l=>/history|activity/i.test(l));
    if(history>=0)await buttons.nth(history).click();
    await expect(dialog.locator("ha-more-info-logbook")).toBeAttached();
    await dialog.locator("ha-more-info-logbook").scrollIntoViewIfNeeded();
    await expect.poll(()=>Array.from(streams.values()).some(s=>s.entity===entity && s.accepted && s.received!==undefined && !results.some(r=>r.sub===s.sub)),{timeout:10000}).toBe(true);
    await dialog.evaluate((el:any)=>el.closeDialog());
    await expect(dialog).toBeHidden();
    await expect.poll(()=>results.length).toBe(n+1);
    expect(results[n].entity).toBe(entity);
    if(entity.startsWith("image.") && process.env.MODE==="baseline"){
      expect(results[n].received).toBe(0);
      expect(results[n].error?.code).toBe("not_found");
    }else expect(results[n].success).toBe(true);
  }
});
TEST
  MODE=baseline bash tests/ha/run.sh "$lab-before" tests/domain-native-close.spec.ts
  source_file=$("$python" -c 'from homeassistant.components.logbook import websocket_api; print(websocket_api.__file__)')
  cp "$source_file" "$lab-original.py"
  trap 'cp "$lab-original.py" "$source_file"' EXIT
  "$python" - "$source_file" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1])
s=p.read_text()
needle="    connection.send_result(msg_id)\n    stream_end_time ="
assert s.count(needle)==1 and "connection.subscriptions[msg_id] = async_noop" in s
p.write_text(s.replace(needle,"    connection.subscriptions[msg_id] = async_noop\n"+needle))
PY
  MODE=patched bash tests/ha/run.sh "$lab-after" tests/domain-native-close.spec.ts
  cp "$lab-original.py" "$source_file"
  trap - EXIT
fi
bash tests/ha/prepare.sh "$lab"
if [[ "$spec" == tests/domain-*.spec.ts ]]; then
  cat tests/ha/domain-audit.yaml >> "$lab/configuration.yaml"
  cp -r tests/ha/custom_components "$lab/"
fi
if [[ "$spec" == tests/domain-native-close.spec.ts ]]; then
  sed -i '/^  resources:/,/^      type: module/d' "$lab/configuration.yaml"
  rm "$lab/www/native-more-info-card.js"
  cat > "$lab/dashboard.yaml" <<'YAML'
views:
  - title: Lab
    path: lab
    cards:
      - type: tile
        entity: input_boolean.garage_open
YAML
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
