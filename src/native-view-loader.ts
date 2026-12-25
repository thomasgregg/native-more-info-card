import { bounded } from "./async.ts";
import { views, type View } from "./native-views.ts";
import type { Hass } from "./types.ts";

type Helpers = { importMoreInfoControl(domain: string): void };
type Picker = (detail: unknown) => Promise<unknown>;
type Request = {
  viewTag?: string; viewImport?: () => Promise<unknown>;
  dialogTag?: string; dialogImport?: () => Promise<unknown>;
  dialogParams?: { action?: string; entityId?: string; mediaPickedCallback?: Picker };
};

// HA exports the domain loader but keeps child imports inside the control.
// Ask an unconnected native instance for its own navigation request. It never
// renders, receives a click, opens a dialog or touches an existing control.
// These private entry points are version-sensitive. Verify the event contract
// before using its importer, and let the card show Retry on any mismatch.
async function navigationRequest(doc: Document, view: View, hass: Hass, id: string) {
  const win = doc.defaultView as (Window & { loadCardHelpers?: () => Promise<Helpers> });
  const registry = win.customElements;
  const spec = views[view];
  const media = view === "media_browser";
  const voice = view === "voice_assistants";

  if (!media && !voice && view !== "clean_areas") throw new Error("Missing native view");
  const owner = voice ? "entity-registry-settings-editor" : "more-info-" + id.split(".")[0];
  if (!registry.get(owner) && "domain" in spec) {
    const helpers = await win.loadCardHelpers?.();
    helpers?.importMoreInfoControl(spec.domain);
  }
  await registry.whenDefined(owner);
  const control = doc.createElement(owner);
  const action = media ? "_showBrowseMedia" : voice ? "_handleVoiceAssistantsClicked" : "_handleCleanAreas";
  const start = Reflect.get(control, action);
  if (typeof start !== "function") throw new Error("Missing native navigation");
  let request: Request | undefined;
  control.addEventListener(media ? "show-dialog" : "show-child-view", event => {
    request = (event as CustomEvent<Request>).detail;
  }, { once: true });
  if (voice) Object.assign(control, { hass });
  else {
    Object.assign(control, { stateObj: hass.states[id] });
    if (!media) Object.assign(control, { _i18n: { localize: hass.localize } });
  }
  start.call(control);
  return { request, control };
}

function checkMedia(request:Request|undefined,id:string) {
  const params = request?.dialogParams;
  if (request?.dialogTag !== "dialog-media-player-browse" || params?.entityId !== id ||
      params.action !== "play" || typeof params.mediaPickedCallback !== "function") {
    throw new Error("Incompatible media browser");
  }
  return { dialogTag:request.dialogTag, dialogImport:request.dialogImport, pick:params.mediaPickedCallback };
}

export async function locationDialog(doc: Document, hass:Hass, id:string, picked:(detail:unknown)=>void) {
  const {request} = await bounded(navigationRequest(doc,"media_browser",hass,id),8000);
  const {dialogTag,dialogImport} = checkMedia(request,id);
  if (!dialogImport) throw new Error("Missing browser importer");
  await bounded(dialogImport(),8000);
  if (!doc.defaultView?.customElements.get(dialogTag)) throw new Error("Missing picker");
  return new CustomEvent("show-dialog", {bubbles:true, composed:true, detail:{
    dialogTag, dialogImport,
    dialogParams:{entityId:id,action:"pick",accept:["directory"],mediaPickedCallback:picked},
  }});
}

async function requestView(doc: Document, view: View, hass: Hass, id: string) {
  const registry = doc.defaultView!.customElements;
  const spec = views[view];
  if (view !== "media_browser" && registry.get(spec.tag)) return;
  const {request,control} = await navigationRequest(doc,view,hass,id);
  if (view === "media_browser") {
    const {pick,dialogImport} = checkMedia(request,id);
    // A dashboard can already have the browser without the dialog's navigation.
    const ready = () => registry.get(spec.tag) && registry.get("ha-dialog-header") &&
      registry.get("ha-icon-button-arrow-prev");
    if (!ready()) await dialogImport?.();
    if (!ready()) throw new Error("Missing browser or navigation");

    // HA's callback owns playback, including TTS announcement semantics.
    // Supply the current API only at the time of an intentional selection.
    return (detail: unknown, current: Hass) => {
      Object.assign(control, { _api: current });
      try { return pick(detail); }
      finally { Object.assign(control, { _api: undefined }); }
    };
  }
  if (request?.viewTag !== spec.tag) throw new Error("Incompatible child view");
  await request.viewImport?.();
  if (!registry.get(spec.tag)) throw new Error("Missing child view");
}

export function loadView(doc: Document, view: View, hass: Hass, id: string) {
  return bounded(requestView(doc, view, hass, id), 8000);
}
