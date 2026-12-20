import { readVisibility, watchVisibility } from "./visibility-preview-bridge.ts";
import { DETAILS_MODES, isDetailsMode, isEntityId } from "./config.ts";
import type { CardConfig, Hass } from "./types.ts";
import { entityName } from "./card-name.ts";
import { registryEntry } from "./entity-registry.ts";
import { optionEnabled, type VisibilityOption } from "./visibility.ts";
import { discoverOptions, visibilityProfile } from "./visibility-registry.ts";
import { localize, languageOf, type Message } from "./localize.ts";

type Field = { name:string; selector?:object; type?:string; default?:string };
type NativeForm = HTMLElement & {
  hass?: Hass;
  schema?: Field[];
  data?: Record<string,unknown>;
  computeLabel?: (schema:Field)=>string;
};

const optionLabels: Record<VisibilityOption,Message> = {
  show_name:"show_name",show_state:"show_state",show_control:"show_control",
  show_buttons:"show_buttons",show_favorites:"show_favorites",
  show_secondary_controls:"show_secondary_controls",show_history:"show_history",show_logbook:"show_logbook",
};

class NativeCardEditor extends HTMLElement {
  private config?: CardConfig;
  private currentHass?: Hass;
  private form?: NativeForm;
  private note?: HTMLElement;
  private available: VisibilityOption[] = [];
  private schemaKey = "";
  private dataKey = "";
  private registry?: unknown;
  private lookupKey?: string;
  private connection?: object;
  private lookupReady=false;
  private epoch = 0;
  set hass(value:Hass) { this.currentHass=value;this.sync(); }
  setConfig(config:CardConfig) { this.config={...config};this.sync(); }
  private unwatch?: ()=>void;
  connectedCallback(){ this.unwatch=watchVisibility(this,()=>this.sync()); this.sync(); }
  disconnectedCallback(){this.unwatch?.();this.epoch++;this.lookupKey=undefined;}
  private sync(){
    if(!this.isConnected || !this.config || !this.currentHass) return;
    const hass=this.currentHass, config=this.config;
    if(!this.form){
      this.form=this.ownerDocument.createElement("ha-form") as NativeForm;
      this.form.addEventListener("value-changed",this.changed);
      this.note=this.ownerDocument.createElement("ha-alert");
      this.note.setAttribute("alert-type","warning");
      this.note.style.marginTop="var(--ha-space-3)";
      this.append(this.form,this.note);
    }
    const ready=!!hass.states[config.entity] && hass.connected!==false && hass.connection?.connected!==false;
    if(this.lookupKey!==config.entity || this.connection!==hass.connection || this.lookupReady!==ready){
      this.lookupReady=ready;
      this.lookupKey=config.entity;this.connection=hass.connection;
      this.registry=undefined;
      const epoch=++this.epoch;
      if(ready)
        void registryEntry(hass,config.entity).then(value=>{if(epoch===this.epoch && this.isConnected){this.registry=value;this.sync();}});
    }
    const entity=hass.states[config.entity];
    this.available=readVisibility(this,config.entity)??discoverOptions(entity,this.registry);
    const showName=optionEnabled(config,"show_name");
    const names=["entity",...this.available.flatMap(key=>key==="show_name" && showName ? [key,"name"] : [key])];
    const labels = Object.fromEntries(names.map(name=>[name,localize(hass,name==="entity"?"entity":name==="name"?"name":config.entity.startsWith("cover.") && name==="show_control"?"show_cover_control":config.entity.startsWith("cover.") && name==="show_favorites"?"show_cover_favorites":optionLabels[name as VisibilityOption])]));
    labels.details=localize(hass,"details");
    const options=DETAILS_MODES.map(value=>({value,label:localize(hass,value)}));
    const placeholder=showName?entityName(hass,config.entity):undefined;
    const schemaKey=JSON.stringify([languageOf(hass),names,labels,placeholder,options]);
    this.form.hass=hass;
    if(this.schemaKey!==schemaKey){
      this.schemaKey=schemaKey;
      this.form.computeLabel=field=>labels[field.name];
      const schema: Field[]=names.map(name=>name==="entity"?{name,selector:{entity:{}}}:name==="name"?{name,default:placeholder,selector:{text:{}}}:{name,selector:{boolean:{}}});
      schema.push({name:"details",selector:{select:{mode:"dropdown",options}}});
      this.form.schema=schema;
    }
    const data={entity:config.entity,details:config.details??"hidden",...Object.fromEntries(this.available.map(key=>[key,optionEnabled(config,key)])),...(showName?{name:config.name??""}:{})};
    const dataKey=JSON.stringify(data);
    if(dataKey!==this.dataKey){this.dataKey=dataKey;this.form.data=data;}
    const notice=entity && visibilityProfile(entity)?.notice?.(entity,config);
    this.note!.hidden=!notice;
    this.note!.style.display=notice?"":"none";
    this.note!.textContent=notice?localize(hass,notice):"";
  }
  private changed=(event:Event)=>{
    event.stopPropagation();
    const value=(event as CustomEvent<{value?:Record<string,unknown>}>).detail?.value;
    if(!value || !this.config || !isEntityId(value.entity)) return;
    const updated={...this.config,entity:value.entity};
    // An entity switch must not copy the other entity's computed defaults.
    if(value.entity===this.config.entity){
      if(isDetailsMode(value.details)){
        if(value.details==="hidden")delete updated.details;
        else updated.details=value.details;
      }
      if(optionEnabled(this.config,"show_name")){
        // Native ha-form emits the full form data and drops an emptied
        // text selector rather than returning an empty string.
        if(typeof value.name==="string" && value.name.trim())updated.name=value.name;
        else if(value.name==null || typeof value.name==="string")delete updated.name;
      }
      for(const key of this.available) if(typeof value[key]==="boolean" && value[key]!==optionEnabled(this.config,key)){
        const defaultValue=key!=="show_name";
        if(value[key]===defaultValue) delete updated[key];
        else updated[key]=value[key] as boolean;
      }
    }
    if(JSON.stringify(updated)===JSON.stringify(this.config))return;
    this.config=updated;this.sync();
    this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:updated},bubbles:true,composed:true}));
  };
}
if(!customElements.get("native-more-info-card-editor"))customElements.define("native-more-info-card-editor",NativeCardEditor);
