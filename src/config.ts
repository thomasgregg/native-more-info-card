import type { CardConfig } from "./types.ts";

export function validateConfig(input: unknown): CardConfig {
  if (!input || typeof input !== "object") throw new Error("Specify a cover entity.");
  const config = input as CardConfig;
  if (typeof config.entity !== "string" || !/^cover\.[a-z0-9_]+$/.test(config.entity)) {
    throw new Error("This feasibility build supports cover entities only.");
  }
  if (config.show_name !== undefined && typeof config.show_name !== "boolean") {
    throw new Error("show_name must be a boolean.");
  }
  return { ...config };
}
