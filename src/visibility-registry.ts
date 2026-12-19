import type { EntityState } from "./types.ts";
import type { VisibilityOption, VisibilityProfile } from "./visibility.ts";
import { coverProfile } from "./cover-visibility.ts";

// One shared domain profile registry for editor discovery and runtime visibility.
// Enable additional domains only after native runtime parity tests.
const profiles: ReadonlyMap<string,VisibilityProfile>=new Map([["cover",coverProfile]]);
export function visibilityProfile(entity?:EntityState): VisibilityProfile | undefined {
  if(!entity || entity.attributes.custom_ui_more_info) return undefined;
  return profiles.get(entity.entity_id.split(".")[0]);
}
export function discoverOptions(entity?:EntityState, registry?:unknown): VisibilityOption[] {
  return entity ? visibilityProfile(entity)?.options(entity,registry)??["show_name"] : ["show_name"];
}
