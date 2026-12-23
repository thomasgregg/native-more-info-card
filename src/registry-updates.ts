import type { Hass } from "./types.ts";

// Some HA views read registry options only on first render. Listen to HA's
// shared event stream only while such a view is mounted.
export function watchOptions(hass: Hass, id: string, refresh: () => void): () => void {
  let active = true;
  let frame: number | undefined;
  const subscription = hass.connection?.subscribeEvents?.(({ data }) => {
    if (!active || data.action !== "update" || data.entity_id !== id ||
        !data.changes || !Object.hasOwn(data.changes, "options") || frame !== undefined) return;
    // Allow the native editor to finish its save and close before reloading.
    frame = requestAnimationFrame(() => {
      frame = undefined;
      if (active) refresh();
    });
  }, "entity_registry_updated")?.catch(() => undefined);

  return () => {
    if (!active) return;
    active = false;
    if (frame !== undefined) cancelAnimationFrame(frame);
    // The card may have been removed before HA confirmed the subscription.
    void subscription?.then(stop => stop?.()).catch(() => undefined);
  };
}
