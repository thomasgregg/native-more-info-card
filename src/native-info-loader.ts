import { bounded } from "./async.ts";

export const INFO_TAG = "ha-more-info-info";
type Registry = Pick<CustomElementRegistry, "get" | "whenDefined">;

// Wait only for HA's native information view. Its own native router selects
// default, hidden, specialized, legacy group and custom More Info elements.
// Never maintain a parallel domain allowlist or open a dialog to preload one.
export class NativeInfoLoader {
  private pending?: Promise<void>;
  private readonly registry: Registry;
  private readonly timeout: number;
  constructor(registry: Registry, timeout = 8000) { this.registry = registry; this.timeout = timeout; }
  load(): Promise<void> {
    if (this.registry.get(INFO_TAG)) return Promise.resolve();
    if (this.pending) return this.pending;
    this.pending = bounded(this.registry.whenDefined(INFO_TAG), this.timeout)
      .then(() => undefined).finally(() => { this.pending = undefined; });
    return this.pending;
  }
}
