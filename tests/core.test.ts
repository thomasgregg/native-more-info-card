import { estimatedHeight, gridOptions, usesFixedRows } from "../src/card-layout.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateConfig } from "../src/config.ts";
import { NativeInfoLoader, INFO_TAG, COVER_TAG } from "../src/native-info-loader.ts";
import { registryEntry } from "../src/entity-registry.ts";
import { localize } from "../src/localize.ts";
import { discoverOptions } from "../src/visibility-registry.ts";
import { effectiveVisibility, coverHasBothModes, coverProfile } from "../src/cover-visibility.ts";
import type { Hass } from "../src/types.ts";

function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
function registry() {
  const tags = new Map<string, CustomElementConstructor>();
  const waiters = new Map<string, ReturnType<typeof deferred<CustomElementConstructor>>>();
  const getWaiter = (name: string) => {
    if (!waiters.has(name)) waiters.set(name, deferred<CustomElementConstructor>());
    return waiters.get(name)!;
  };
  return {
    get: (name: string) => tags.get(name),
    whenDefined: (name: string) => tags.has(name) ? Promise.resolve(tags.get(name)!) : getWaiter(name).promise,
    define: (name: string) => {
      const ctor = class {} as CustomElementConstructor;
      tags.set(name, ctor); getWaiter(name).resolve(ctor);
    },
  };
}

test("config is cover-only, validates syntax and preserves HA layout fields", () => {
  const input = {entity:"cover.gate", grid_options:{rows:"auto"}};
  assert.deepEqual(validateConfig(input), input);
  assert.notEqual(validateConfig(input), input);
  for (const invalid of [null, {}, {entity:42}, {entity:"light.a"}, {entity:"cover."}, {entity:"cover.<html>"}]) {
    assert.throws(() => validateConfig(invalid));
  }
});
test("show_name is optional and accepts only boolean values", () => {
  for (const show_name of [true, false]) {
    assert.equal(validateConfig({entity:"cover.gate", show_name}).show_name, show_name);
  }
  assert.equal(validateConfig({entity:"cover.gate"}).show_name, undefined);
  for (const show_name of ["true", "false", 1, 0, null, {}]) {
    assert.throws(() => validateConfig({entity:"cover.gate", show_name}), /show_name must be a boolean/);
  }
});
test("loader shares in-flight request and waits for both definitions", async () => {
  const reg = registry(); let calls = 0;
  const loader = new NativeInfoLoader(reg, async () => ({importMoreInfoControl: () => {calls++; reg.define(COVER_TAG);}}), 200);
  const first = loader.load(), second = loader.load();
  assert.equal(first, second);
  await Promise.resolve();
  assert.equal(calls, 1);
  reg.define(INFO_TAG); await first;
  await loader.load(); assert.equal(calls, 1);
});
test("loader times out, then recovers on a subsequent request", async () => {
  const reg = registry();
  const loader = new NativeInfoLoader(reg, async () => undefined, 15);
  await assert.rejects(loader.load(), /timed out/);
  reg.define(INFO_TAG); reg.define(COVER_TAG); await loader.load();
});
test("loader recovers after rejected helper import", async () => {
  const reg = registry(); let calls = 0;
  const loader = new NativeInfoLoader(reg, async () => {if (++calls === 1) throw Error("load failed"); reg.define(COVER_TAG); return undefined;}, 100);
  reg.define(INFO_TAG);
  await assert.rejects(loader.load(), /load failed/); await loader.load();
});
test("registry deduplicates same entity but not different entities or connections", async () => {
  const a = deferred<unknown>(); const requests: string[] = [];
  const hass: Hass = {states:{}, connection:{}, callWS: async message => {requests.push(message.entity_id); return a.promise;}};
  const first = registryEntry(hass,"cover.a");
  const second = registryEntry({...hass},"cover.a");
  assert.equal(first,second);
  const other = registryEntry(hass,"cover.b");
  const otherSession = registryEntry({...hass,connection:{}},"cover.a");
  assert.notEqual(first,other); assert.notEqual(first,otherSession);
  a.resolve({entity_id:"cover.a"}); await Promise.all([first,other,otherSession]);
  assert.deepEqual(requests,["cover.a","cover.b","cover.a"]);
  await registryEntry(hass,"cover.a"); assert.equal(requests.length,4);
});
test("registry distinguishes unregistered entity from transient error and allows retry", async () => {
  let attempt = 0;
  const hass: Hass = {states:{},connection:{},callWS:async () => {attempt++; if(attempt===1) throw {code:"not_found"}; if(attempt===2) throw Error("offline"); return {id:3};}};
  assert.equal(await registryEntry(hass,"cover.a"),null);
  assert.equal(await registryEntry(hass,"cover.a"),undefined);
  assert.deepEqual(await registryEntry(hass,"cover.a"),{id:3});
});
test("German and English fallback", () => {
  assert.equal(localize({states:{},language:"de-DE"},"retry"),"Erneut versuchen");
  assert.equal(localize({states:{},language:"fr"},"retry"),"Retry");
});

test("discover editor roles from capabilities, not device class", () => {
  const state=(features:number,device_class="gate")=>({entity_id:"cover.a",state:"open",attributes:{supported_features:features,device_class}});
  assert.deepEqual(discoverOptions(state(7)),["show_name","show_state","show_control","show_buttons","show_favorites"]);
  assert.deepEqual(discoverOptions(state(7,"shutter")),discoverOptions(state(7,"gate")));
  assert.deepEqual(discoverOptions(state(3)),["show_name","show_state","show_control","show_buttons"]);
  assert.deepEqual(discoverOptions(state(7),null),["show_name","show_state","show_control","show_buttons"]);
  assert.deepEqual(discoverOptions(state(15)),["show_name","show_state","show_control","show_buttons","show_favorites"]);
  assert.deepEqual(discoverOptions(state(128)),["show_name","show_state","show_control","show_favorites"]);
  assert.deepEqual(discoverOptions(undefined),["show_name"]);
  assert.deepEqual(discoverOptions({...state(7),attributes:{custom_ui_more_info:"other"}}),["show_name"]);
});
test("explicit button opt-out includes Stop; missing capabilities fail open",()=>{
  const config={entity:"cover.a",show_buttons:false};
  const state=(supported_features:number)=>({entity_id:"cover.a",state:"open",attributes:{supported_features}});
  assert.equal(effectiveVisibility(config,state(7)).buttons,false);
  assert.equal(coverHasBothModes(state(4|128)),true);
  assert.equal(effectiveVisibility(config,state(15)).buttons,false);
  assert.equal(effectiveVisibility(config,state(64|128)).buttons,false);
  assert.equal(effectiveVisibility(config,undefined).buttons,true);
  for(const flags of [8,64,15,255]){
    assert.ok(discoverOptions(state(flags)).includes("show_buttons"));
    assert.equal(effectiveVisibility({entity:"cover.a"},state(flags)).buttons,true);
    assert.equal(coverProfile.notice?.(state(flags),config),"stop_hidden");
    assert.equal(coverProfile.notice?.(state(flags),{entity:"cover.a"}),undefined);
  }
  assert.equal(coverProfile.notice?.(state(7),config),undefined);
  assert.equal(coverProfile.notice?.(state(NaN),config),undefined);
  assert.equal(effectiveVisibility({entity:"cover.a"},state(7)).control,true);
  for(const key of ["show_state","show_control","show_buttons","show_favorites"]) assert.throws(()=>validateConfig({entity:"cover.a",[key]:"false"}));
});

test("layout estimates native content before mount and preserves fit-content default",()=>{
  const config={entity:"cover.a"};
  assert.equal(gridOptions(config).rows,"auto");
  assert.ok(gridOptions(config).min_rows>1);
  assert.ok(gridOptions({...config,show_state:false,show_buttons:false}).min_rows<gridOptions(config).min_rows);
  assert.ok(estimatedHeight(config)>estimatedHeight({...config,show_control:false}));
  assert.equal(usesFixedRows(config),false);
  assert.equal(usesFixedRows({...config,grid_options:{columns:6,rows:"auto"}}),false);
  assert.equal(usesFixedRows({...config,grid_options:{columns:6,rows:1}}),true);
  assert.equal(usesFixedRows({...config,layout_options:{grid_rows:2}}),true);
});
