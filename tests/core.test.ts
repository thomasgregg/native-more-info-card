import { supportsView, viewNames } from "../src/native-views.ts";
import { minimumColumns } from "../src/native-exceptions.ts";
import { fitGraphic, fitSurface, requestedRows, cardSize, contentRows, gridOptions, pickerCardSize, PICKER_MAX_ROWS, scaledMinimumColumns } from "../src/card-layout.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { cardName } from "../src/card-name.ts";
import { validateConfig } from "../src/config.ts";
import { NativeInfoLoader, INFO_TAG } from "../src/native-info-loader.ts";
import { registryEntry } from "../src/entity-registry.ts";
import { localize, translations, dictionaryMessage, languageOf } from "../src/localize.ts";
import { discoverOptions } from "../src/visibility-registry.ts";
import { effectiveVisibility, coverHasBothModes } from "../src/cover-visibility.ts";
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

test("config accepts any valid HA entity ID and preserves layout fields", () => {
  const input = {entity:"cover.gate", grid_options:{rows:"auto"}};
  assert.deepEqual(validateConfig(input), input);
  assert.notEqual(validateConfig(input), input);
  for(const domain of ["light","sensor","weather","custom_domain","alarm_control_panel"]) assert.equal(validateConfig({entity:domain+".a"}).entity,domain+".a");
  for (const invalid of [null, {}, {entity:42}, {entity:"cover."}, {entity:"cover.<html>"}]) {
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
test("zoom is an optional positive whole percentage", () => {
  const config = {entity:"light.a", grid_options:{rows:"auto"}};
  assert.deepEqual(validateConfig(config), config);
  for (const zoom of [1, 40, 50, 80, 99, 100, 125]) {
    assert.deepEqual(validateConfig({...config,zoom}), {...config,zoom});
  }
  for (const zoom of [0, -1, 80.5, "80", NaN, Infinity, null]) {
    assert.throws(() => validateConfig({...config,zoom}), /zoom must be a positive whole percentage/);
  }
});
test("zoom adjusts the Sections width floor without scaling the grid gaps", () => {
  assert.equal(scaledMinimumColumns(6,1),6);
  assert.equal(scaledMinimumColumns(6,.8),5);
  assert.equal(scaledMinimumColumns(6,.5),4);
  assert.equal(scaledMinimumColumns(6,.4),3);
  assert.equal(scaledMinimumColumns(4,.5),3);
  assert.equal(scaledMinimumColumns(6,1.25),8);
  assert.equal(scaledMinimumColumns(12,1.25),12);
});
test("loader shares in-flight request and waits only for native information", async () => {
  const reg = registry();
  const loader = new NativeInfoLoader(reg, 200);
  const first = loader.load(), second = loader.load();
  assert.equal(first, second);
  reg.define(INFO_TAG); await first;
  await loader.load();
});
test("loader times out, then recovers on a subsequent request", async () => {
  const reg = registry();
  const loader = new NativeInfoLoader(reg, 15);
  await assert.rejects(loader.load(), /timed out/);
  reg.define(INFO_TAG); await loader.load();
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
test("locale priority, regional variants and unsupported language fallback", () => {
  for(const locale of ["de-DE","de-AT","DE_ch"]) assert.equal(localize({states:{},language:locale},"retry"),"Erneut versuchen");
  for(const locale of ["fr","fr-CH","fr-CA","FR_fr"]) assert.equal(localize({states:{},language:locale},"retry"),"Réessayer");
  assert.equal(localize({states:{},language:"en",locale:{language:"fr"}},"retry"),"Réessayer");
  for(const locale of ["ja","ar","constructor","__proto__",""]) assert.equal(localize({states:{},language:locale},"retry"),"Retry");
  assert.equal(localize(undefined,"retry"),"Retry");
  assert.equal(languageOf({states:{},locale:{language:""},language:"fr"}),"fr");
});
test("translation dictionaries contain exactly the English keys with nonempty strings",()=>{
  const keys=Object.keys(translations.en).sort();
  for(const dictionary of Object.values(translations)){
    assert.deepEqual(Object.keys(dictionary).sort(),keys);
    for(const text of Object.values(dictionary))assert.ok(text.trim().length);
  }
  assert.equal(dictionaryMessage({},"retry"),"Retry");
  assert.equal(dictionaryMessage({retry:"  "},"retry"),"Retry");
});
test("native HA translations preferred when available, otherwise per-key fallback",()=>{
  const hass:Hass={states:{},language:"fr",localize:key=>({
    "ui.panel.lovelace.editor.card.generic.show_name":"Nom (HA)",
    "ui.common.retry":"Retry"
  } as Record<string,string>)[key]};
  assert.equal(localize(hass,"show_name"),"Nom (HA)");
  assert.equal(localize(hass,"retry"),"Réessayer");
  assert.equal(localize(hass,"show_state"),"Afficher l’état");
  assert.equal(localize({...hass,localize:key=>key},"entity"),"Entité");
  assert.equal(localize({...hass,language:"ja",localize:()=>"再試行"},"retry"),"再試行");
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
  assert.equal(effectiveVisibility(config,state(NaN)).buttons,true);
  for(const flags of [8,64,15,255]){
    assert.ok(discoverOptions(state(flags)).includes("show_buttons"));
    assert.equal(effectiveVisibility(config,state(flags)).buttons,false);
    assert.equal(effectiveVisibility({entity:"cover.a"},state(flags)).buttons,true);
  }
  assert.equal(effectiveVisibility({entity:"cover.a"},state(7)).control,true);
  for(const key of ["show_state","show_control","show_buttons","show_favorites","show_members"]) assert.throws(()=>validateConfig({entity:"cover.a",[key]:"false"}));
});

test("layout uses measured content and native grid metrics, never estimates a minimum",()=>{
  assert.deepEqual(gridOptions(),{columns:12,min_columns:6,rows:"auto"});
  assert.deepEqual(gridOptions(6),{columns:12,min_columns:6,rows:"auto",min_rows:6});
  assert.equal(cardSize(),6);
  assert.equal(cardSize(334),7);
  assert.equal(contentRows(312),5);
  assert.equal(contentRows(313),6);
  assert.equal(contentRows(334,72,12),5);
  assert.equal(contentRows(1),1);
});

test("picker metadata projects exactly the measured row count without double rounding",()=>{
  for(let rows=1;rows<=PICKER_MAX_ROWS;rows++)assert.equal(contentRows(pickerCardSize(rows)*50),rows);
});

test("name override is optional, plain text, and independent of show_name",()=>{
  const entity={entity_id:"cover.a",state:"open",attributes:{friendly_name:"Gate"}};
  const hass:Hass={states:{"cover.a":entity},formatEntityName:()=>"Native gate"};
  const config={entity:"cover.a",show_name:true};
  assert.equal(cardName(config,hass),"Native gate");
  assert.equal(cardName({...config,name:" Custom gate "},hass),"Custom gate");
  assert.equal(cardName({...config,name:"<b>Gate</b>"},hass),"<b>Gate</b>");
  assert.equal(cardName({...config,name:"  "},hass),"Native gate");
  assert.equal(cardName({...config,name:"Custom",show_name:false},hass),"");
  assert.equal(cardName(config,{states:{}}),"cover.a");
  for(const name of [null,1,false,{}])assert.throws(()=>validateConfig({...config,name}),/name must be a string/);
  assert.equal(validateConfig({...config,name:"Custom"}).name,"Custom");
});

test("Details is optional and accepts only its three documented modes", () => {
  const config = {entity:"light.office"};
  assert.equal(validateConfig(config).details, undefined);
  for(const details of ["hidden", "collapsed", "expanded"]) {
    assert.equal(validateConfig({...config,details}).details, details);
  }
  for(const details of [true,false,null,"","open",1,["expanded"],{}]) {
    assert.throws(()=>validateConfig({...config,details}), /details must be/);
  }
  assert.equal(localize({states:{},language:"fr-CH"},"expanded"),"Dépliés");
  assert.equal(localize({states:{},language:"de"},"collapsed"),"Eingeklappt");
  assert.equal(localize({states:{},language:"it",localize:k=>k.endsWith(".details")?"Dettagli":undefined},"details"),"Dettagli");
});

test("view names are fixed, default routing stays open and choices follow HA capabilities",()=>{
  for (const view of viewNames) assert.equal(validateConfig({entity:"lock.test", view}).view,view);
  for (const view of [null, {}, "constructor", "__proto__", "ha-more-info-details", ""]) {
    assert.throws(()=>validateConfig({entity:"custom.test",view}), /view/);
  }
  const guest={states:{}};
  const admin={states:{},user:{is_admin:true},entities:{"alarm_control_panel.home":{}}};
  assert.ok(supportsView("info",guest,"custom.test"));
  assert.ok(supportsView("history",guest,"lock.test"));
  assert.ok(!supportsView("history",guest,"camera.test"));
  assert.ok(!supportsView("history",{...guest,config:{components:[]}},"lock.test"));
  assert.ok(!supportsView("related",guest,"light.test"));
  assert.ok(supportsView("related",admin,"lock.test"));
  assert.ok(supportsView("voice_assistants",admin,"alarm_control_panel.home"));
  assert.ok(!supportsView("voice_assistants",admin,"light.test"));
  assert.ok(!supportsView("add_to",guest,"switch.test"));
  assert.ok(supportsView("add_to",{...guest,auth:{external:{config:{hasEntityAddTo:true}}}},"switch.test"));
  for (const [view,domain,feature] of [["clean_areas","vacuum",16384],["media_browser","media_player",131072]] as const) {
    const id=domain+".test";
    assert.ok(!supportsView(view,guest,id));
    assert.ok(supportsView(view,{states:{[id]:{entity_id:id,state:"on",attributes:{supported_features:feature|1}}}},id));
  }
});

test("Activity alone can show text sensors but cannot plot numeric measurements",()=>{
  const id="sensor.lab";
  for (const [attrs,activity] of [
    [{device_class:"enum"},true],[{},true],[{device_class:"temperature"},false],
    [{unit_of_measurement:"%"},false],[{state_class:"measurement"},false],
  ] as const) {
    const states={[id]:{entity_id:id,state:"unknown",attributes:attrs}};
    assert.equal(supportsView("history",{states,config:{components:["logbook"]}},id),activity);
    assert.ok(supportsView("history",{states,config:{components:["history"]}},id));
  }
  const guest={states:{},user:{is_admin:false},entities:{[id]:{}}};
  assert.ok(!supportsView("voice_assistants",guest,id));
});

test("width follows the selected view and only recognized graphics qualify",()=>{
  for (const entity of ["media_player.a","conversation.a","switch.a","custom.a"]) {
    for (const view of viewNames) {
      const full = view==="media_browser" || (view==="info" && /^(media_player|conversation)\./.test(entity));
      assert.equal(minimumColumns({entity,view}),full?12:6);
    }
  }
  assert.equal(minimumColumns({entity:"cover.gate"},true),4);
  assert.equal(minimumColumns({entity:"cover.gate",view:"details"},true),6);
});

test("standalone graphic includes the themed edges in its two rows",()=>{
  const metrics={row:56,gap:8};
  assert.deepEqual(fitGraphic(208,174,2,metrics),{minRows:2,target:86});
  assert.deepEqual(fitGraphic(120,86,2,metrics),{minRows:2,target:86});
  assert.deepEqual(fitGraphic(208,174,1,metrics),{minRows:2,target:86});
  assert.deepEqual(fitGraphic(208,174,4,metrics),{minRows:2,target:214});
  assert.deepEqual(fitGraphic(208,174,undefined,metrics),{minRows:2,target:undefined});
  assert.deepEqual(fitGraphic(208,174,2,{row:40,gap:5}),{minRows:2,target:51});
  assert.deepEqual(fitGraphic(208,128,2,metrics),{minRows:3,target:104});
});

test("row budgets preserve surrounding content, respect themes and have a stable floor",()=>{
  const metrics={row:56,gap:8};
  assert.deepEqual(fitSurface(350,300,2,3,metrics),{minRows:3,target:134});
  assert.deepEqual(fitSurface(184,134,2,3,metrics),{minRows:3,target:134});
  assert.deepEqual(fitSurface(350,300,2,1,metrics),{minRows:3,target:120});
  assert.deepEqual(fitSurface(350,300,2,undefined,metrics),{minRows:3,target:undefined});
  assert.deepEqual(fitSurface(550,480,4,6,metrics),{minRows:6,target:306});
  assert.deepEqual(fitSurface(550,480,4,6,{row:40,gap:5}),{minRows:6,target:195});
  assert.deepEqual(fitSurface(255,230,4,3,metrics,.5),{minRows:3,target:159});
  assert.deepEqual(fitSurface(110,60,2,3,metrics),{minRows:2,target:134});
});

test("preserve explicit HA grid limits and read only numeric row requests",()=>{
  const entity="light.a";
  const grid_options={columns:3,rows:4,min_rows:1,min_columns:1};
  const config=validateConfig({entity,grid_options});
  assert.deepEqual(config.grid_options,grid_options);
  assert.equal(requestedRows(config),4);
  assert.equal(requestedRows({entity,grid_options:{rows:2,min_rows:4}}),4);
  assert.equal(requestedRows({entity,grid_options:{rows:5,max_rows:3}}),3);
  assert.equal(requestedRows({entity,grid_options:{columns:6},layout_options:{grid_rows:3}}),undefined);
  assert.equal(requestedRows({entity,layout_options:{grid_rows:3}}),3);
  for(const rows of [0,-1,"auto","4",Infinity,NaN]) {
    assert.equal(requestedRows({entity,grid_options:{rows}}),undefined);
  }
});

test("show_navigation accepts only booleans and leaves the default implicit",()=>{
  const base={entity:"media_player.a",view:"media_browser"};
  assert.equal(validateConfig(base).show_navigation,undefined);
  for (const show_navigation of [true,false]) {
    assert.equal(validateConfig({...base,show_navigation}).show_navigation,show_navigation);
  }
  for (const show_navigation of [null,0,1,"false","true",{}]) {
    assert.throws(()=>validateConfig({...base,show_navigation}),/show_navigation must be a boolean/);
  }
});

test("start_location stores only persistent browse identifiers and a safe display title",()=>{
  const base={entity:"media_player.a",view:"media_browser"};
  const current={media_content_type:"current",media_content_id:""};
  const config=validateConfig({...base,start_location:{...current,children:[{}],thumbnail:"https://example.com",title:" Current playlists "}});
  assert.deepEqual(config.start_location,{...current,title:"Current playlists"});
  assert.deepEqual(validateConfig({...base,start_location:{...current,media_content_id:0}}).start_location,
    {...current,media_content_id:"0"});
  for(const id of ["media-source://media_source/local/Podcasts","library://playlist/7","some folder/冬"]) {
    assert.equal(validateConfig({...base,start_location:{...current,media_content_id:id}}).start_location?.media_content_id,id);
  }
  for(const invalid of [null,[],{},7,"", {media_content_type:"directory"}, {...current,media_content_type:"  "},
    ...[{},false,1.5,"https://host/file","/api/item?authSig=private","data:payload","token=secret"].map(media_content_id=>({...current,media_content_id}))]){
    assert.throws(()=>validateConfig({...base,start_location:invalid}),/start_location/);
  }
});
