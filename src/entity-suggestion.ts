import { isEntityId } from "./config.ts";
import type { EntityState, Hass } from "./types.ts";

// Keep picker policy separate from the native router and the manual selector.
const dimmable = new Set(["brightness", "color_temp", "white", "hs", "xy", "rgb", "rgbw", "rgbww"]);
const shades = new Set(["blind", "shade", "shutter", "curtain"]);

function available(hass: Hass, id: string): EntityState | undefined {
  const state = hass.states[id];
  if (!isEntityId(id) || !state || state.entity_id !== id ||
      !state.state || state.state === "unknown" || state.state === "unavailable" ||
      !state.attributes || state.attributes.restored || "custom_ui_more_info" in state.attributes)
    return undefined;
  return state;
}

// By entity is an explicit choice. HA adds this config directly to the dashboard.
export function entitySuggestion(hass: Hass, id: string) {
  return available(hass, id)
    ? { config: { type: "custom:native-more-info-card", entity: id } }
    : null;
}

function suitableExample(hass: Hass, id: string): boolean {
  const domain = id.split(".", 1)[0];
  if (!["light", "cover", "climate", "fan"].includes(domain)) return false;
  const state = available(hass, id);
  if (!state) return false;
  const entry = hass.entities?.[id] as {
    hidden?: boolean; entity_category?: string; platform?: string;
    capabilities?: { group_entities?: unknown };
  } | undefined;
  const a = state.attributes;
  if (entry?.hidden || entry?.entity_category || entry?.platform === "group" ||
      Array.isArray(entry?.capabilities?.group_entities) ||
      Array.isArray(a.group_entities) || Array.isArray(a.entity_id)) return false;
  if (domain === "light") {
    // Brightness can be missing while the light is off.
    return Array.isArray(a.supported_color_modes) &&
      a.supported_color_modes.some(mode => dimmable.has(mode));
  }
  const flags = a.supported_features;
  if (typeof flags !== "number" || !Number.isSafeInteger(flags) || flags <= 0) return false;
  // HA CoverEntityFeature.SET_POSITION, ClimateEntityFeature.TARGET_TEMPERATURE
  // or TARGET_TEMPERATURE_RANGE, FanEntityFeature.SET_SPEED.
  if (domain === "cover") return typeof a.device_class === "string" &&
    shades.has(a.device_class) && (flags & 4) !== 0;
  if (domain === "climate") return (flags & 3) !== 0;
  return domain === "fan" && (flags & 1) !== 0;
}

export function defaultEntity(hass?: Hass, unused?: readonly string[], used?: readonly string[]): string {
  if (!hass) return "";
  // Only callers that omit both lists need a fallback. Respect explicit empty lists.
  const first = unused ?? (used === undefined ? Object.keys(hass.states) : []);
  const matches = (id: string) => suitableExample(hass, id);
  return first.find(matches) ?? used?.find(matches) ?? "";
}
