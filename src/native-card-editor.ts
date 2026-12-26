import { locationDialog } from "./native-view-loader.ts";
import { mediaLocation } from "./media-location.ts";
import { isView, supportsView, viewNames } from "./native-views.ts";
import { readVisibility, watchVisibility } from "./visibility-preview-bridge.ts";
import { DEFAULT_ZOOM, DETAILS_MODES, isDetailsMode, isEntityId, isZoom } from "./config.ts";
import type { CardConfig, Hass } from "./types.ts";
import { entityName } from "./card-name.ts";
import { registryEntry } from "./entity-registry.ts";
import { optionEnabled, type VisibilityOption } from "./visibility.ts";
import { discoverOptions } from "./visibility-registry.ts";
import { localize, languageOf, type Message } from "./localize.ts";

type Field = { name:string; required?:boolean; selector?:object; type?:string; default?:string };
type NativeForm = HTMLElement & {
  hass?: Hass;
  schema?: Field[];
  data?: Record<string,unknown>;
  computeLabel?: (schema:Field)=>string;
  computeHelper?: (schema:Field)=>string;
};
type ZoomField = HTMLElement & {value?:string};

const optionLabels: Record<VisibilityOption,Message> = {
  show_navigation:"show_navigation",
  show_name:"show_name",show_state:"show_state",show_control:"show_control",
  show_buttons:"show_buttons",show_favorites:"show_favorites",
  show_secondary_controls:"show_secondary_controls",show_members:"show_members",
  show_history:"show_history",show_logbook:"show_logbook",
};

class NativeCardEditor extends HTMLElement {
  private config?: CardConfig;
  private currentHass?: Hass;
  private selectionForm?: NativeForm;
  private form?: NativeForm;
  private zoomField?: ZoomField;
  private locationField?: HTMLElement;
  private locationKey = "";
  private locationEpoch = 0;
  private displayedZoom?: number;
  private available: VisibilityOption[] = [];
  private selectionKey = "";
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
  disconnectedCallback(){this.unwatch?.();this.epoch++;this.locationEpoch++;this.lookupKey=undefined;}
  private sync(){
    if(!this.isConnected || !this.config || !this.currentHass) return;
    const hass=this.currentHass, config=this.config;
    if(!this.form || !this.selectionForm){
      // The directory picker and commit-on-blur Zoom input sit between two
      // ha-forms. Use the same row gap as HA's own ha-form-grid.
      this.style.display="grid";
      this.style.gridTemplateColumns="minmax(0, 1fr)";
      this.style.rowGap="var(--ha-space-6)";
      this.selectionForm=this.ownerDocument.createElement("ha-form") as NativeForm;
      this.selectionForm.className="card-selection";
      this.selectionForm.addEventListener("value-changed",this.selectionChanged);
      this.form=this.ownerDocument.createElement("ha-form") as NativeForm;
      this.form.className="card-options";
      this.form.addEventListener("value-changed",this.changed);
      this.append(this.selectionForm,this.form);
    }
    const info=(config.view??"info")==="info";
    this.syncSelection(this.selectionForm,config,hass);
    this.syncLocation(config,hass);
    this.syncZoomField(!!config.entity,config,hass);
    const ready=info && !!hass.states[config.entity] && hass.connected!==false && hass.connection?.connected!==false;
    if(this.lookupKey!==config.entity || this.connection!==hass.connection || this.lookupReady!==ready){
      this.lookupReady=ready;
      this.lookupKey=config.entity;this.connection=hass.connection;
      this.registry=undefined;
      const epoch=++this.epoch;
      if(ready)
        void registryEntry(hass,config.entity).then(value=>{if(epoch===this.epoch && this.isConnected){this.registry=value;this.sync();}});
    }
    const entity=hass.states[config.entity];
    this.available=info ? readVisibility(this,config.entity)??discoverOptions(entity,this.registry)
      : config.view==="media_browser" ? ["show_name","show_navigation"] : ["show_name"];
    const showName=optionEnabled(config,"show_name");
    const names=(config.entity ? this.available : []).flatMap(key=>key==="show_name" && showName ? [key,"name"] : [key]);
    const labels = Object.fromEntries(names.map(name=>[name,localize(hass,name==="name"?"name":config.entity.startsWith("cover.") && name==="show_control"?"show_cover_control":config.entity.startsWith("cover.") && name==="show_favorites"?"show_cover_favorites":optionLabels[name as VisibilityOption])]));
    labels.details=localize(hass,"details");
    const options=DETAILS_MODES.map(value=>({value,label:localize(hass,value)}));
    const placeholder=showName?entityName(hass,config.entity):undefined;
    const schemaKey=JSON.stringify([languageOf(hass),names,labels,placeholder,options,info]);
    this.form.hass=hass;
    if(this.schemaKey!==schemaKey){
      this.schemaKey=schemaKey;
      this.form.computeLabel=field=>labels[field.name];
      const hint=localize(hass,"navigation_hint");
      this.form.computeHelper=field=>field.name==="show_navigation"?hint:"";
      const schema: Field[]=names.map(name=>name==="name"?{name,default:placeholder,selector:{text:{}}}:{name,selector:{boolean:{}}});
      if (config.entity && info) schema.push({name:"details",required:true,selector:{select:{mode:"dropdown",options}}});
      this.form.hidden=!schema.length;
      this.form.schema=schema;
    }
    const data={...(info?{details:config.details??"hidden"}:{}),...Object.fromEntries(this.available.map(key=>[key,optionEnabled(config,key)])),...(showName?{name:config.name??""}:{})};
    const dataKey=JSON.stringify(data);
    if(dataKey!==this.dataKey){this.dataKey=dataKey;this.form.data=data;}
  }

  private syncSelection(form:NativeForm,config:CardConfig,hass:Hass) {
    const choices=viewNames.filter(view=>view===config.view || supportsView(view,hass,config.entity))
      .map(value=>({value,label:localize(hass,value)}));
    const labels={entity:localize(hass,"entity"),view:localize(hass,"view")};
    const key=JSON.stringify([!!config.entity,choices,labels]);
    form.hass=hass;
    if (this.selectionKey!==key) {
      this.selectionKey=key;
      const schema:Field[]=[{name:"entity",required:true,selector:{entity:{}}}];
      if (config.entity) schema.push({name:"view",required:true,selector:{select:{mode:"dropdown",options:choices}}});
      form.computeLabel=field=>field.name==="entity"?labels.entity:labels.view;
      form.schema=schema;
    }
    const view=config.view??"info";
    if (form.data?.entity!==config.entity || form.data?.view!==view) form.data={entity:config.entity,view};
  }

  private syncLocation(config:CardConfig,hass:Hass) {
    const visible=config.view==="media_browser";
    // HA can still browse a server-side library when its playback device is offline.
    const enabled=visible && supportsView("media_browser",hass,config.entity) &&
      hass.connected!==false && hass.connection?.connected!==false;
    const location=mediaLocation(config.start_location);
    const key=JSON.stringify([visible,enabled,config.entity,location,languageOf(hass),hass.user?.id]);
    if (key===this.locationKey && this.connection===hass.connection) return;
    this.locationKey=key;
    this.locationEpoch++;
    if (!visible) {
      this.locationField?.remove();
      this.locationField=undefined;
      return;
    }
    // HA owns the trigger, keyboard behaviour, label, value and clear icon.
    // Keep the same field mounted so the dialog can return focus to it.
    if (!this.locationField) {
      const field=this.locationField=this.ownerDocument.createElement("ha-picker-field");
      field.setAttribute("icon","mdi:folder-outline");
      field.addEventListener("click",()=>{
        if (field===this.locationField && !field.hasAttribute("disabled")) void this.chooseLocation();
      });
      field.addEventListener("clear",event=>{
        event.stopPropagation();
        if (field===this.locationField && this.config?.start_location) this.saveLocation();
      });
      this.selectionForm!.after(field);
    }
    const field=this.locationField;
    field.setAttribute("label",localize(hass,"start_location"));
    field.setAttribute("value",location
      ? location.title || location.media_content_id || location.media_content_type
      : localize(hass,"media_library"));
    field.toggleAttribute("hide-clear-icon",!location);
    field.toggleAttribute("disabled",!enabled);
  }

  private saveLocation(location?:CardConfig["start_location"]) {
    if (!this.config) return;
    const updated={...this.config};
    if (location) updated.start_location=location;
    else delete updated.start_location;
    this.applyConfig(updated);
  }

  private async chooseLocation() {
    const epoch=++this.locationEpoch;
    const current=()=>this.isConnected && this.locationEpoch===epoch;
    const fail=()=>this.dispatchEvent(new CustomEvent("hass-notification",{
      bubbles:true,composed:true,detail:{message:localize(this.currentHass!,"location_error")},
    }));
    try {
      const dialog=await locationDialog(this.ownerDocument,this.currentHass!,this.config!.entity,detail=>{
        if (!current()) return;
        this.locationEpoch++;
        const {item,navigateIds}=(detail??{}) as {item?:{can_expand?:boolean;can_play?:boolean;children?:unknown[];title?:string};navigateIds?:unknown[]};
        if (!item?.can_expand || !Array.isArray(navigateIds) || !navigateIds.length) { fail(); return; }
        // Playable containers can also be chosen with the + on a child.
        // In that case the path still points to the parent.
        if (item.can_play && !Array.isArray(item.children)) {
          const child=mediaLocation(item);
          if (child) this.saveLocation(child);
          else fail();
          return;
        }
        if (navigateIds.length===1) { this.saveLocation(); return; }
        // Keep the requested ID, even when the response resolves a dynamic folder.
        const location=mediaLocation(navigateIds.at(-1));
        if (!location) { fail(); return; }
        this.saveLocation(mediaLocation({...location,title:item.title??location.title}));
      });
      if (current()) this.dispatchEvent(dialog);
    } catch { if (current()) fail(); }
  }

  private syncZoomField(visible:boolean, config:CardConfig, hass:Hass) {
    if (!this.zoomField && visible) {
      const field = this.zoomField = this.ownerDocument.createElement("ha-input") as ZoomField;
      field.setAttribute("type","number");
      field.setAttribute("inputmode","numeric");
      field.setAttribute("min","1");
      field.setAttribute("step","1");
      field.setAttribute("input-suffix","%");
      field.setAttribute("auto-validate","");
      // Commit once, before the editor reflows its preview and Layout tab.
      field.addEventListener("focusout",this.commitZoom);
      field.addEventListener("keydown",event=>{
        if (event.key!=="Enter" || event.isComposing) return;
        event.preventDefault();
        event.stopPropagation();
        this.commitZoom();
      });
      this.form!.before(field);
    }
    const field = this.zoomField;
    if (!field) return;
    field.style.display=visible?"block":"none";
    if (!visible) { this.displayedZoom=undefined; return; }
    const label=localize(hass,"zoom");
    if (field.getAttribute("label")!==label) field.setAttribute("label",label);
    const zoom = isZoom(config.zoom) ? config.zoom : DEFAULT_ZOOM;
    if (this.displayedZoom!==zoom) {
      this.displayedZoom=zoom;
      field.value=String(zoom);
    }
  }

  private commitZoom=()=>{
    const field=this.zoomField, config=this.config;
    if (!field || !config?.entity) return;
    const input=field.value?.trim();
    const zoom=input ? Number(input) : DEFAULT_ZOOM;
    if (!isZoom(zoom)) return;
    if (zoom!==(config.zoom??DEFAULT_ZOOM)) {
      const updated={...config};
      if (zoom===DEFAULT_ZOOM) delete updated.zoom;
      else updated.zoom=zoom;
      this.applyConfig(updated);
    }
    field.value=String(zoom);
  };

  private selectionChanged=(event:Event)=>{
    event.stopPropagation();
    const value=(event as CustomEvent<{value?:Record<string,unknown>}>).detail?.value;
    if(!value || !this.config || !isEntityId(value.entity)) return;
    const updated={...this.config,entity:value.entity};
    // An entity switch must not copy the other entity's computed defaults.
    if(value.entity!==this.config.entity){
      delete updated.start_location;
      if(updated.view && this.currentHass && !supportsView(updated.view,this.currentHass,value.entity)) delete updated.view;
    } else if(isView(value.view) && value.view!==(this.config.view??"info")){
      if(value.view==="info")delete updated.view;
      else if(this.currentHass && supportsView(value.view,this.currentHass,value.entity))updated.view=value.view;
    }
    this.applyConfig(updated);
  };
  private changed=(event:Event)=>{
    event.stopPropagation();
    const value=(event as CustomEvent<{value?:Record<string,unknown>}>).detail?.value;
    if(!value || !this.config?.entity) return;
    const updated={...this.config};
    if((this.config.view??"info")==="info" && isDetailsMode(value.details)){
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
    this.applyConfig(updated);
  };
  private applyConfig(updated:CardConfig){
    if(JSON.stringify(updated)===JSON.stringify(this.config))return;
    this.config=updated;this.sync();
    this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:updated},bubbles:true,composed:true}));
  }
}
if(!customElements.get("native-more-info-card-editor"))customElements.define("native-more-info-card-editor",NativeCardEditor);
