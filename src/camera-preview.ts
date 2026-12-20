import { entityName } from "./card-name.ts";
import type { Hass } from "./types.ts";

// A single authenticated HA still per mounted preview. Never create a player,
// subscribe to a stream, poll the camera or copy its access token into the DOM.
export class CameraPreview {
  private request = new AbortController();
  private url?: string;
  private image: HTMLImageElement;

  constructor(parent: HTMLElement, hass: Hass, id: string, unavailable: () => void) {
    this.image = parent.ownerDocument.createElement("img");
    this.image.alt = entityName(hass, id);
    this.image.setAttribute("width", "100%");
    this.image.hidden = true;
    parent.append(this.image);
    const signal = this.request.signal;
    this.image.onload = () => { if (!signal.aborted) this.image.hidden = false; };
    this.image.onerror = () => { if (!signal.aborted) unavailable(); };
    void this.load(hass, id, signal).catch(() => { if (!signal.aborted) unavailable(); });
  }

  private async load(hass: Hass, id: string, signal: AbortSignal) {
    const response = await hass.callApiRaw?.("GET", "camera_proxy/" + id, undefined, undefined, signal);
    if (!response?.ok) throw new Error("No camera image");
    const still = await response.blob();
    if (signal.aborted) return;
    if (!still.size || !still.type.startsWith("image/")) throw new Error("Invalid camera image");
    this.url = URL.createObjectURL(still);
    this.image.src = this.url;
  }

  disconnect() {
    this.request.abort();
    this.image.onload = this.image.onerror = null;
    this.image.remove();
    this.image.removeAttribute("src");
    if (this.url) URL.revokeObjectURL(this.url);
  }
}
