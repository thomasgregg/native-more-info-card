import { localize } from "./localize.ts";
import { views, type View } from "./native-views.ts";
import type { Hass } from "./types.ts";
import type { loadView } from "./native-view-loader.ts";

export const MEDIA_VIEWPORT = "min(65dvh, 30rem)";

export type NativeView = HTMLElement & {
  hass?: Hass;
  entry?: unknown;
  updateComplete?: Promise<unknown>;
};
type Browser = NativeView & { navigateIds: unknown[] };

// Mount one native view in the existing light DOM. Event handlers live only
// on this instance. Never copy a selected item or live path into card config.
export function createAlternate(
  body: HTMLElement, name: Exclude<View,"info">, id: string, hass: Hass,
  pick: Awaited<ReturnType<typeof loadView>>, current: () => Hass | undefined,
): NativeView {
  const doc = body.ownerDocument;
  const spec = views[name];
  const el = doc.createElement(spec.tag) as NativeView;
  if (!(spec.target in el) || ("entry" in spec && !("entry" in el))) throw new Error("Unexpected native view");
  if (spec.target === "params") Object.assign(el, { params: name === "voice_assistants" ? {} : {entityId:id} });
  else Object.assign(el, { entityId: id });
  if (name !== "add_to" && name !== "media_browser") {
    if (!("hass" in el)) throw new Error("Missing HA context");
    el.hass = hass;
  }
  if (name === "details") Object.assign(el, { yamlMode:false });
  if (name === "clean_areas") el.addEventListener("close-child-view", e => e.stopPropagation());
  if (name === "voice_assistants") {
    el.addEventListener("entity-entry-updated", event => {
      const entry = (event as CustomEvent).detail;
      if (current() && entry?.entity_id === id) el.entry = entry;
    });
  }
  if (name === "media_browser") {
    if (!pick || !("navigateIds" in el) || !("action" in el)) throw new Error("Missing browser API");
    const browser = el as Browser;
    Object.assign(browser, { action:"play", navigateIds:[{media_content_id:undefined,media_content_type:undefined}] });
    // HA virtualizes the library and needs a definite viewport. Only its
    // own scroller scrolls. The card adds no scrolling container.
    browser.style.height = MEDIA_VIEWPORT;
    const back = doc.createElement("ha-button");
    back.setAttribute("appearance","plain");
    const updateBack = () => {
      if (browser.navigateIds.length < 2) back.remove();
      else if (!back.isConnected) {
        back.textContent = localize(current() ?? hass,"back");
        body.insertBefore(back,browser);
      }
    };
    back.addEventListener("click", () => {
      if (!current() || browser.navigateIds.length < 2) return;
      browser.navigateIds = browser.navigateIds.slice(0,-1);
      updateBack();
    });
    browser.addEventListener("media-browsed", event => {
      event.stopPropagation();
      const { ids, current: item } = (event as CustomEvent).detail ?? {};
      if (!browser.isConnected || !Array.isArray(ids) || !ids.length) return;
      // A load result echoes its original array. A late result must not
      // navigate the user to a folder they have already left.
      if (item && ids !== browser.navigateIds) return;
      browser.navigateIds = ids;
      updateBack();
    });
    browser.addEventListener("media-picked", async event => {
      event.stopPropagation();
      const api = current();
      const detail = (event as CustomEvent).detail;
      if (!api || !browser.isConnected || typeof detail?.item?.media_content_id !== "string" ||
          typeof detail.item.media_content_type !== "string") return;
      try { await pick(detail,api); }
      catch {
        if (current()) browser.dispatchEvent(new CustomEvent("hass-notification", {
          detail:{message:localize(api,"play_error")}, bubbles:true, composed:true,
        }));
      }
    });
    browser.addEventListener("close-dialog", e=>e.stopPropagation());
  }
  return el;
}
