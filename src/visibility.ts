import type { CardConfig, EntityState, NativeInfo } from "./types.ts";

// Semantic roles shared by the editor and renderer. HA owns every control.
// Unknown domains/elements deliberately have no mapping.
export const VISIBILITY_OPTIONS = [
  "show_name", "show_navigation", "show_state", "show_control", "show_buttons", "show_favorites",
  "show_secondary_controls", "show_members", "show_history", "show_logbook",
] as const;
export type VisibilityOption = typeof VISIBILITY_OPTIONS[number];

export function optionEnabled(config: CardConfig, option: VisibilityOption): boolean {
  return config[option] ?? option !== "show_name";
}

export interface VisibilityScan {
  roots: (ShadowRoot | null | undefined)[];
  hide: Set<HTMLElement>;
  available?: Set<VisibilityOption>;
  /** Native wrappers that must not exceed the card content width. */
  constrain?: Set<HTMLElement>;
  /** A responsive square with no other visible native controls. */
  singleGraphic?: HTMLElement;
  /** Native sibling-margin stacks where a hidden tail must not leave a gap. */
  trimStacks?: Set<HTMLElement>;
  /** Extra terminal margins owned by a known, empty trailing control group. */
  trimMargins?: Set<HTMLElement>;
}
export interface VisibilityProfile {
  options(entity:EntityState, registry?:unknown): VisibilityOption[];
  inspect(view:NativeInfo, config:CardConfig, entity:EntityState): VisibilityScan;
}
