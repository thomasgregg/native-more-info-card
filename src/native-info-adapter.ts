import { INFO_TAG } from "./native-info-loader.ts";
import type { Hass, NativeInfo } from "./types.ts";

// The only boundary that knows the internal native element and its properties.
// Keep HA's own context tree intact. No cloned hass, DOM extraction or patches.
export function createNativeInfo(document: Document, entityId: string, hass: Hass): NativeInfo {
  const view = document.createElement(INFO_TAG) as NativeInfo;
  view.entityId = entityId;
  view.hass = hass;
  view.editMode = false;
  return view;
}
export function updateNativeInfo(view: NativeInfo, hass: Hass): void {
  if (view.hass !== hass) view.hass = hass;
}
