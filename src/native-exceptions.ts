// Explicit compatibility exceptions, not a routing whitelist.
// All other domains continue through HA's own native router.
import { views } from "./native-views.ts";
import type { CardConfig } from "./types.ts";

export function minimumColumns(config?: CardConfig, singleGraphic = false): number {
  const view = config?.view ?? "info";
  const spec = views[view];
  if ("minColumns" in spec) return spec.minColumns;
  if (view !== "info") return 6;
  if (singleGraphic) return 4;
  const domain = config?.entity.split(".")[0];
  return domain==="conversation" || domain==="media_player" ? 12 : 6;
}
