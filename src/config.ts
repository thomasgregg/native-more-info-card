import type { CardConfig } from "./types.ts";
import { VISIBILITY_OPTIONS } from "./visibility.ts";

// Entity domains are open-ended: HA and custom integrations own routing.
export function isEntityId(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9_]+\.[a-z0-9_]+$/.test(value);
}
export function validateConfig(input: unknown): CardConfig {
  if (!input || typeof input !== "object") throw new Error("Specify an entity.");
  const config = input as CardConfig;
  if (!isEntityId(config.entity)) throw new Error("Specify a valid entity ID.");
  for (const option of VISIBILITY_OPTIONS) {
    if (config[option] !== undefined && typeof config[option] !== "boolean") throw new Error(`${option} must be a boolean.`);
  }
  if (config.name !== undefined && typeof config.name !== "string") throw new Error("name must be a string.");
  return { ...config };
}
