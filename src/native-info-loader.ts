import { bounded } from "./async.ts";
import type { CardHelpers } from "./types.ts";

export const INFO_TAG = "ha-more-info-info";
export const COVER_TAG = "more-info-cover";
type Registry = Pick<CustomElementRegistry, "get" | "whenDefined">;

export class NativeInfoLoader {
  private pending?: Promise<void>;
  private readonly registry: Registry;
  private readonly helpers: () => Promise<CardHelpers | undefined>;
  private readonly timeout: number;
  constructor(registry: Registry, helpers: () => Promise<CardHelpers | undefined>, timeout = 8000) {
    this.registry = registry; this.helpers = helpers; this.timeout = timeout;
  }

  load(): Promise<void> {
    if (this.registry.get(INFO_TAG) && this.registry.get(COVER_TAG)) return Promise.resolve();
    if (this.pending) return this.pending;
    const run = async () => {
      // HA's root preloads the Information component on startup. Never open
      // or manipulate a dialog to obtain it. The native content lazily loads
      // the domain too; the documented helper allows a bounded readiness check.
      const infoReady = this.registry.whenDefined(INFO_TAG);
      const coverReady = this.registry.get(COVER_TAG) ? Promise.resolve() : (async () => {
        const helpers = await this.helpers();
        await helpers?.importMoreInfoControl?.("cover");
        await this.registry.whenDefined(COVER_TAG);
      })();
      await bounded(Promise.all([infoReady, coverReady]), this.timeout);
    };
    this.pending = run().finally(() => { this.pending = undefined; });
    return this.pending;
  }
}
