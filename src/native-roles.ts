import type { CardConfig, EntityState, NativeInfo } from "./types.ts";
import { optionEnabled, type VisibilityOption, type VisibilityScan } from "./visibility.ts";

// Shared component vocabulary, not a domain allowlist. Inspect only the
// native information view and its routed component's own HTML wrappers.
// Never enter arbitrary custom controls or nested entities (e.g. groups).
const roles: Readonly<Record<string, VisibilityOption>> = {
  "ha-more-info-state-header": "show_state",
  "ha-state-control-toggle": "show_control",
  "ha-state-control-light-brightness": "show_control",
  "ha-state-control-fan-speed": "show_control",
  "ha-state-control-climate-temperature": "show_control",
  "ha-state-control-climate-humidity": "show_control",
  "ha-state-control-humidifier-humidity": "show_control",
  "ha-state-control-valve-position": "show_control",
  "ha-state-control-valve-toggle": "show_control",
  "ha-state-control-vacuum-status": "show_control",
  "ha-more-info-control-select-container": "show_secondary_controls",
  "ha-more-info-light-favorite-colors": "show_favorites",
  "ha-more-info-valve-favorite-positions": "show_favorites",
  "ha-more-info-timer-presets": "show_favorites",
  "ha-more-info-history": "show_history",
  "ha-more-info-logbook": "show_logbook",
};
const direct = (root: ParentNode | undefined | null, selector: string) =>
  Array.from(root?.children ?? []).find(el => el.matches(selector)) as HTMLElement | undefined;

export function routedElement(view: NativeInfo): HTMLElement | undefined {
  const content = direct(direct(direct(view.shadowRoot,".container"),".content"),"more-info-content");
  return Array.from(content?.shadowRoot?.children ?? []).find(el=>el.localName.startsWith("more-info-")) as HTMLElement | undefined;
}

export function inspectNativeRoles(view: NativeInfo, config: CardConfig, entity: EntityState): VisibilityScan {
  const root = view.shadowRoot;
  const content = direct(direct(root,".container"),".content");
  const router = direct(content,"more-info-content");
  const routed = routedElement(view);
  const roots = [root,router?.shadowRoot,routed?.shadowRoot];
  const hide = new Set<HTMLElement>();
  const available = new Set<VisibilityOption>(["show_name"]);
  if(entity.attributes.custom_ui_more_info) return {roots,hide,available};
  function consider(el: Element) {
    const role = roles[el.localName];
    if(!role) return;
    if(role==="show_state" && ["unknown","unavailable"].includes(entity.state)) return;
    available.add(role);
    if(!optionEnabled(config,role))hide.add(el as HTMLElement);
  }
  for(const el of Array.from(content?.children??[]))consider(el);
  function visit(parent: ParentNode) {
    for(const el of Array.from(parent.children)) {
      consider(el);
      // Traverse only inert HTML layout wrappers; do not enter HA custom
      // elements, their shadow roots, templates, or nested entity controls.
      if(["div","section","span"].includes(el.localName))visit(el);
    }
  }
  if(routed?.shadowRoot)visit(routed.shadowRoot);
  return {roots,hide,available};
}
