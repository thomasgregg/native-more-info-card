import { mediaLocation } from "./media-location.ts";
import { isView } from "./native-views.ts";
import type { CardConfig, DetailsMode } from "./types.ts";
import { VISIBILITY_OPTIONS } from "./visibility.ts";

export const DETAILS_MODES = ["hidden", "collapsed", "expanded"] as const;
export const DEFAULT_ZOOM = 100;

export function isZoom(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export function isDetailsMode(value: unknown): value is DetailsMode {
  return DETAILS_MODES.some(mode => mode === value);
}

// Entity domains are open-ended: HA and custom integrations own routing.
export function isEntityId(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9_]+\.[a-z0-9_]+$/.test(value);
}
export function validateConfig(input: unknown, allowPickerDraft = false): CardConfig {
  if (!input || typeof input !== "object") throw new Error("Specify an entity.");
  const config = input as CardConfig;
  if (!isEntityId(config.entity) && !(allowPickerDraft && config.entity === "")) throw new Error("Specify a valid entity ID.");
  if (config.view !== undefined && !isView(config.view)) throw new Error("Unknown native card view.");
  for (const option of VISIBILITY_OPTIONS) {
    if (config[option] !== undefined && typeof config[option] !== "boolean") throw new Error(`${option} must be a boolean.`);
  }
  if (config.name !== undefined && typeof config.name !== "string") throw new Error("name must be a string.");
  if (config.zoom !== undefined && !isZoom(config.zoom)) {
    throw new Error("zoom must be a positive whole percentage.");
  }
  if (config.details !== undefined && !isDetailsMode(config.details)) {
    throw new Error("details must be hidden, collapsed or expanded.");
  }
  if (config.start_location !== undefined) {
    const location = mediaLocation(config.start_location);
    if (!location) throw new Error("start_location requires a media_content_type and a persistent media_content_id.");
    return { ...config, start_location:location };
  }
  return { ...config };
}
