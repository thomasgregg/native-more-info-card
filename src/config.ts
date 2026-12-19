import type { CardConfig } from "./types.ts";
import { VISIBILITY_OPTIONS } from "./visibility.ts";

export function validateConfig(input: unknown): CardConfig {
  if (!input || typeof input !== "object") throw new Error("Specify a cover entity.");
  const config = input as CardConfig;
  if (typeof config.entity !== "string" || !/^cover\.[a-z0-9_]+$/.test(config.entity)) {
    throw new Error("This feasibility build supports cover entities only.");
  }
  for (const option of VISIBILITY_OPTIONS) {
    if (config[option] !== undefined && typeof config[option] !== "boolean") throw new Error(`${option} must be a boolean.`);
  }
  if (config.name !== undefined && typeof config.name !== "string") throw new Error("name must be a string.");
  return { ...config };
}
