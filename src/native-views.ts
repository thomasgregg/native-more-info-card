import numericClasses from "./numeric-sensor-classes.json" with { type: "json" };
import { INFO_TAG } from "./native-info-loader.ts";
import type { Hass } from "./types.ts";

// Fixed HA contracts. No user-supplied element names, imports or callbacks.
// Only view-specific requirements belong here. The default router is open.
export const views = {
  info: { tag: INFO_TAG, target: "entityId", entry: true },
  media_browser: { minColumns: 12, viewportRows: 4, tag: "ha-media-player-browse", target: "entityId", domain: "media_player", feature: 131072 },
  clean_areas: { tag: "ha-more-info-view-vacuum-clean-areas", target: "params", domain: "vacuum", feature: 16384, refreshOnOptions: true },
  history: { tag: "ha-more-info-history-and-logbook", target: "entityId" },
  details: { tag: "ha-more-info-details", target: "params" },
  related: { tag: "ha-more-info-related", target: "params", entry: true, admin: true },
  add_to: { tag: "ha-more-info-add-to", target: "entityId" },
  voice_assistants: { tag: "ha-more-info-view-voice-assistants", target: "params", entry: true, admin: true },
} as const;
export type View = keyof typeof views;
export const viewNames = Object.keys(views) as View[];
export function isView(value: unknown): value is View {
  return typeof value === "string" && Object.hasOwn(views, value);
}

export function supportsView(view: View, hass: Hass, id: string): boolean {
  const spec = views[view];
  const domain = id.split(".")[0];
  const admin = hass.user?.is_admin === true;
  if ("admin" in spec && !admin) return false;
  if ("domain" in spec) {
    return domain === spec.domain &&
      !!(Number(hass.states[id]?.attributes.supported_features) & spec.feature);
  }
  if (view === "history") {
    const components = hass.config?.components;
    if (domain === "camera" || domain === "configurator") return false;
    if (!components || components.includes("history")) return true;
    if (!components.includes("logbook") || domain === "counter" || domain === "proximity") return false;
    // HA excludes numeric sensors from Activity. History can still plot them.
    const attrs = hass.states[id]?.attributes;
    return !!attrs && (domain !== "sensor" || !("unit_of_measurement" in attrs ||
      "state_class" in attrs || numericClasses.includes(String(attrs.device_class))));
  }
  if (view === "add_to") return admin || hass.auth?.external?.config?.hasEntityAddTo === true;
  if (view === "voice_assistants") return !!hass.entities?.[id];
  return true;
}
