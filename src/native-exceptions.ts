// Explicit compatibility exceptions, not a routing whitelist.
// All other domains continue through HA's own native router.
export function minimumColumns(entityId?: string): number {
  const domain=entityId?.split(".")[0];
  return domain==="conversation" || domain==="media_player" ? 12 : 6;
}
