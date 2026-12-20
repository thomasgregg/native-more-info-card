import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultEntity, entitySuggestion } from "../src/entity-suggestion.ts";
import { validateConfig } from "../src/config.ts";
import type { Hass } from "../src/types.ts";

const light = "light.off";
const shade = "cover.office";
function fixture(): Hass {
  const states: Hass["states"] = {};
  for (const [id, attributes] of Object.entries({
    [light]: {supported_color_modes:["color_temp"]},
    [shade]: {device_class:"shutter", supported_features:4},
    "climate.range": {supported_features:2},
    "climate.heat": {supported_features:1},
    "fan.speed": {supported_features:1},
    "cover.gate": {device_class:"gate", supported_features:4},
    "cover.no_position": {device_class:"blind", supported_features:3},
    "light.simple": {supported_color_modes:["onoff"]},
    "sensor.temp": {device_class:"temperature"},
    "fan.invalid": {supported_features:-1},
    "camera.front": {}, "conversation.assist": {}, "custom.device": {}
  })) states[id] = {entity_id:id, state:"off", attributes};
  return {states};
}

test("by card uses HA list order, including off lights, without ranking domains",()=>{
  const h=fixture();
  const valid=[light,shade,"climate.range","climate.heat","fan.speed"];
  for (const a of valid) for (const b of valid) {
    assert.equal(defaultEntity(h,[a,b],[]),a);
    assert.equal(defaultEntity(h,[a],[b]),a);
    assert.equal(defaultEntity(h,["cover.gate"],[a,b]),a);
  }
  assert.equal(defaultEntity(h),light);
  assert.equal(defaultEntity(h,[],[]),"");
  assert.equal(defaultEntity(undefined),"");
  for (const id of Object.keys(h.states).filter(id=>!valid.includes(id))) {
    assert.equal(defaultEntity(h,[id],[]),"");
    assert.deepEqual(entitySuggestion(h,id),{config:{type:"custom:native-more-info-card",entity:id}});
  }
});

test("groups and registry exclusions only apply to automatic examples",()=>{
  for (const entry of [{hidden:true},{entity_category:"config"},{entity_category:"diagnostic"},
    {platform:"group"},{capabilities:{group_entities:["light.a"]}}]) {
    const h=fixture();h.entities={[light]:entry};
    assert.equal(defaultEntity(h,[light],[shade]),shade);
    assert.equal(entitySuggestion(h,light)?.config.entity,light);
  }
  for(const key of ["entity_id","group_entities"]){
    const h=fixture();h.states[shade].attributes[key]=["cover.a"];
    assert.equal(defaultEntity(h,[shade],[]),"");
    assert.equal(entitySuggestion(h,shade)?.config.entity,shade);
  }
});

test("both paths skip stale states, invalid IDs and custom overrides",()=>{
  for(const change of [{state:"unavailable"},{state:"unknown"},{entity_id:"other.id"},
    {attributes:{restored:true}},{attributes:{custom_ui_more_info:"my-view"}}]){
    const h=fixture(); Object.assign(h.states[light],change);
    assert.equal(defaultEntity(h,[light],[shade]),shade);
    assert.equal(entitySuggestion(h,light),null);
  }
  for(const id of ["camera.missing","bad","", "camera../x"])
    assert.equal(entitySuggestion(fixture(),id),null);
});

test("picker draft keeps validation for all other settings",()=>{
  assert.throws(()=>validateConfig({entity:""}));
  assert.deepEqual(validateConfig({entity:""},true),{entity:""});
  for(const cfg of [{}, {entity:"wrong"}, {entity:"",details:"invalid"},{entity:"",show_state:"no"}])
    assert.throws(()=>validateConfig(cfg,true));
});
