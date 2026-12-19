import { bounded } from "./async.ts";
import type { Hass } from "./types.ts";

// In-flight only: no permanent cache of favorites, permissions or failures.
const pending = new WeakMap<object, Map<string, Promise<unknown>>>();

export function registryEntry(hass: Hass, entityId: string): Promise<unknown> {
  if (!hass.callWS) return Promise.resolve(undefined);
  const scope = hass.connection ?? hass;
  let requests = pending.get(scope);
  if (!requests) pending.set(scope, requests = new Map());
  const existing = requests.get(entityId);
  if (existing) return existing;
  const call = Promise.resolve().then(() => hass.callWS!({
    type: "config/entity_registry/get", entity_id: entityId,
  }));
  const request = bounded(call, 5000).catch((error: unknown) =>
    typeof error === "object" && error !== null && "code" in error &&
      error.code === "not_found" ? null : undefined,
  ).finally(() => requests!.delete(entityId));
  requests.set(entityId, request);
  return request;
}
