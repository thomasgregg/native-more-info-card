import type { CardConfig, EntityState } from "./types.ts";
import { optionEnabled, type VisibilityOption, type VisibilityProfile } from "./visibility.ts";

// HA frontend 20261125.5 data/feature/cover_entity_feature.ts.
// Only used for safe discovery and visibility, never to generate or execute commands.
const COVER = { open:1, close:2, position:4, stop:8, openTilt:16, closeTilt:32, stopTilt:64, tilt:128 };
const coverFeatures = (entity?: EntityState) => {
  const value = entity?.attributes.supported_features;
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
};
const has = (features: number, mask: number) => Boolean(features & mask);
const buttonMask = COVER.open | COVER.close | COVER.stop | COVER.openTilt | COVER.closeTilt | COVER.stopTilt;
const positionMask = COVER.open | COVER.close | COVER.position | COVER.stop;
const tiltMask = COVER.openTilt | COVER.closeTilt | COVER.stopTilt | COVER.tilt;

// This is a conservative schema prediction, not a live control mount.
// Registry null means the native favorites component cannot exist.
function discoverCoverOptions(entity: EntityState, registry?: unknown): VisibilityOption[] {
  const result: VisibilityOption[] = ["show_name"];
  result.push("show_state", "show_control");
  const f = coverFeatures(entity);
  if (f === undefined) return result;
  if (has(f, buttonMask)) result.push("show_buttons");
  if (has(f, COVER.position | COVER.tilt) && registry !== null) result.push("show_favorites");
  return result;
}

export function coverHasBothModes(entity?: EntityState): boolean {
  const f = coverFeatures(entity);
  return f !== undefined && has(f, positionMask) && has(f, tiltMask);
}
export function effectiveVisibility(config: CardConfig, entity?: EntityState) {
  const showButtons = optionEnabled(config, "show_buttons") || coverFeatures(entity) === undefined;
  return {
    state: optionEnabled(config, "show_state"),
    control: optionEnabled(config, "show_control"),
    buttons: showButtons,
    favorites: optionEnabled(config, "show_favorites"),
  };
}

// The compatibility boundary: only proven direct paths within our native view.
// Never search nested groups, unknown components, global DOM or other cards.
const COVER_ROLES = {
  state: "ha-more-info-state-header",
  main: ".main-control",
  control: "ha-state-control-cover",
  buttons: "ha-more-info-cover-buttons",
  favorites: "ha-more-info-cover-favorite-positions",
} as const;

function child(root: ParentNode, selector: string): HTMLElement | undefined {
  return Array.from(root.children).find(el=>el.matches(selector)) as HTMLElement | undefined;
}
function coverParts(root: ShadowRoot) {
  const controls = child(root, ".controls");
  const main = controls && child(controls, COVER_ROLES.main);
  return {
    state: child(root, COVER_ROLES.state),
    main,
    controls,
    control: main && child(main, COVER_ROLES.control),
    buttons: controls && child(controls, COVER_ROLES.buttons),
    favorites: controls && child(controls, COVER_ROLES.favorites),
  };
}

export const coverProfile: VisibilityProfile = {
  options: discoverCoverOptions,
  inspect(view,config,entity){
    const root = view.shadowRoot;
    if (!root) return {roots:[],hide:new Set()};
    const container = child(root,".container") ?? root;
    const content = child(container,".content");
    const router = content && child(content,"more-info-content");
    const contentRoot = router?.shadowRoot;
    const cover = contentRoot && child(contentRoot,"more-info-cover");
    const coverRoot = cover?.shadowRoot;
    const roots=[root,contentRoot,coverRoot];
    if (!coverRoot) return {roots,hide:new Set()};
    const parts = coverParts(coverRoot);
    // Don't guess new layouts. A missing primary component disables filtering.
    if (!parts.state || !parts.control || !parts.main || !parts.buttons || !parts.controls) {
      return {roots,hide:new Set()};
    }
    const v = effectiveVisibility(config,entity);
    const hide = new Set<HTMLElement>();
    if (!v.state) hide.add(parts.state);
    if (!v.control) {
      // Keep native position/tilt mode selector when another mode-dependent
      // control is visible. Otherwise remove the empty wrapper as well.
      const retainMode = coverHasBothModes(entity) && (v.buttons || (v.favorites && !!parts.favorites));
      hide.add(retainMode ? parts.control : parts.main);
    }
    if (!v.buttons) hide.add(parts.buttons);
    if (!v.favorites && parts.favorites) hide.add(parts.favorites);
    // The native dialog centers an intrinsically sized main wrapper. In a
    // narrow dashboard card its child can overflow despite max-width:100%.
    // Constrain the wrapper, preserving native SVG geometry and interaction.
    // Accept only the known single-control shape. A mode selector,
    // a member section or an unfamiliar sibling keeps the usual minimum.
    const only = (root: ParentNode, element: HTMLElement) =>
      Array.from(root.children).every(el => el === element || el.localName === "style" || hide.has(el as HTMLElement));
    // Use the editor's capability check. A missing row alone can also mean
    // HA is still loading favorites. The sibling checks still guard live rows.
    const favoritesExpected = v.favorites && discoverCoverOptions(entity, view.entry).includes("show_favorites");
    const singleGraphic = v.control && !v.state && !v.buttons && !favoritesExpected &&
      !coverHasBothModes(entity) && content && contentRoot && cover &&
      router && only(container,content) && only(content,router) &&
      only(contentRoot,cover) && only(coverRoot,parts.controls) &&
      only(parts.controls,parts.main) && only(parts.main,parts.control)
      ? parts.main : undefined;
    return {roots,hide,singleGraphic,constrain:new Set([parts.main]),trimStacks:new Set([parts.controls])};
  },
};
