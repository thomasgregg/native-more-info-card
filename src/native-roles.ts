import type { CardConfig, EntityState, NativeInfo } from "./types.ts";
import { optionEnabled, type VisibilityOption, type VisibilityScan } from "./visibility.ts";

// Shared component vocabulary, not a domain allowlist. Inspect only the
// native information view and its routed component's own HTML wrappers.
// Never enter arbitrary custom controls or nested entities (e.g. groups).
const roles: Readonly<Record<string, VisibilityOption>> = {
  "ha-more-info-state-header": "show_state",
  "ha-state-control-toggle": "show_control",
  "ha-state-control-light-brightness": "show_control",
  "light-color-rgb-picker": "show_control",
  "light-color-temp-picker": "show_control",
  "ha-state-control-fan-speed": "show_control",
  "ha-state-control-climate-temperature": "show_control",
  "ha-state-control-climate-humidity": "show_control",
  "ha-state-control-humidifier-humidity": "show_control",
  "ha-state-control-valve-position": "show_control",
  "ha-state-control-valve-toggle": "show_control",
  "ha-state-control-vacuum-status": "show_control",
  "ha-state-control-lawn_mower-status": "show_control",
  "ha-state-control-water_heater-temperature": "show_control",
  "ha-state-control-valve-buttons": "show_buttons",
  "ha-duration-input": "show_control",
  "ha-more-info-control-select-container": "show_secondary_controls",
  "ha-more-info-light-favorite-colors": "show_favorites",
  "ha-more-info-valve-favorite-positions": "show_favorites",
  "ha-more-info-timer-presets": "show_favorites",
  "ha-more-info-history": "show_history",
  "ha-more-info-logbook": "show_logbook",
};
const direct = (root: ParentNode | undefined | null, selector: string) =>
  Array.from(root?.children ?? []).find(el => el.matches(selector)) as HTMLElement | undefined;

export function nativeRouter(view: NativeInfo): HTMLElement | undefined {
  return direct(direct(direct(view.shadowRoot,".container"),".content"),"more-info-content");
}

export function routedElement(view: NativeInfo): HTMLElement | undefined {
  const content = nativeRouter(view);
  return Array.from(content?.shadowRoot?.children ?? []).find(el=>el.localName.startsWith("more-info-")) as HTMLElement | undefined;
}

// HA gives each summary row a bottom margin for the next section. Its
// router remains mounted even when it renders nothing. Only trim a gap
// created by this card hiding the tail of a known summary layout.
export function trailingSummaryRow(
  router: HTMLElement | undefined, entity: EntityState, hide: Set<HTMLElement>, hidingMembers: boolean,
): HTMLElement | undefined {
  if (!router?.shadowRoot || !router.parentElement ||
      "custom_ui_more_info" in entity.attributes || "custom_ui_state_card" in entity.attributes) return;
  const rows = Array.from(router.parentElement.children) as HTMLElement[];
  if (rows.pop() !== router || rows[0]?.localName !== "state-card-content") return;
  let index = 1;
  if (rows[index]?.localName === "ha-more-info-history") index++;
  if (rows[index]?.localName === "ha-more-info-logbook") index++;
  if (index !== rows.length) return;

  // Ignore Lit markers and fallback style tags. A specialized control,
  // a loading view or any unfamiliar content keeps all its own spacing.
  const root = router.shadowRoot;
  if (Array.from(root.childNodes).some(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) return;
  const children = Array.from(root.children).filter(el => el.localName !== "style");
  const [control, grid] = children;
  if (control && (control.localName !== "more-info-default" || !control.shadowRoot ||
      control.shadowRoot.childElementCount || control.shadowRoot.textContent?.trim() || control.childNodes.length)) return;
  if (children.length > 2 || (grid && (!hidingMembers || grid.localName !== "hui-section" ||
      !grid.hasAttribute("hidden")))) return;

  let last = rows.length - 1;
  while (last >= 0 && hide.has(rows[last])) last--;
  if (last >= 0 && (grid || last < rows.length - 1)) return rows[last];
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
  // Native HTML action rows have no component tag of their own. Recognize
  // only audited, direct shapes; a generic ".buttons"/".actions" selector
  // would also hide security, update or navigation controls.
  function actionRow(el: Element): VisibilityOption | undefined {
    if (el.localName !== "div") return;
    const children = Array.from(el.children);
    if (!children.length) return;
    const directControls = el.parentElement?.matches("div.controls") && el.parentElement.parentNode === routed?.shadowRoot;
    if (el.matches(".actions") &&
        ((routed?.localName === "more-info-timer" && directControls) ||
         (routed?.localName === "more-info-counter" && el.parentNode === routed.shadowRoot)) &&
        children.every(child => child.localName === "ha-button")) return "show_buttons";
    if (el.matches(".buttons") && directControls && children.length === 1) {
      if (routed?.localName === "more-info-fan" && children[0].localName === "ha-outlined-icon-button") return "show_buttons";
      if (["more-info-vacuum", "more-info-lawn_mower"].includes(routed?.localName ?? "") &&
          children[0].localName === "ha-control-button-group" &&
          children[0].children.length &&
          Array.from(children[0].children).every(child => child.localName === "ha-control-button")) return "show_buttons";
    }
  }
  const trimMargins = new Set<HTMLElement>();
  function consider(el: Element) {
    const role = roles[el.localName] ?? actionRow(el);
    if(!role) return;
    // HA creates this slot even for devices with no menus. Lit leaves
    // comment nodes inside it. A later childList mutation reruns the scan.
    if (role === "show_secondary_controls" && !el.childElementCount && !el.textContent?.trim()) {
      hide.add(el as HTMLElement);
      return;
    }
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
  const controls = direct(routed?.shadowRoot, "div.controls");
  if (controls) {
    // HA uses :not(:last-child) even if the last menu has no content.
    // Match direct menu hosts and the light view's single unlabelled wrapper.
    const next = controls.nextElementSibling;
    const menu = next?.matches("div:not([class])") && next.childElementCount === 1 &&
      !next.textContent?.trim() ? next.firstElementChild : next;
    const endsWithHiddenMenu = !!next && !next.nextElementSibling &&
      menu?.localName === "ha-more-info-control-select-container" && hide.has(menu as HTMLElement);
    if (endsWithHiddenMenu) trimMargins.add(controls);

    const last = Array.from(controls.children).reverse().find(el => !hide.has(el as HTMLElement)) as HTMLElement | undefined;
    if (last?.nextElementSibling && last.matches(
      "ha-state-control-fan-speed, ha-duration-input, ha-icon-button-group, div.actions"
    )) {
      // Avoid resetting intentional status margins on vacuum/mower controls.
      trimMargins.add(last);
    }
    // A terminal standalone power button has two extra native gutters
    // before the menu. Preserve top and side spacing and all active menus.
    if (last && endsWithHiddenMenu && last.matches("div.buttons") &&
        actionRow(last) === "show_buttons" && last.firstElementChild?.localName === "ha-outlined-icon-button") {
      trimMargins.add(last);
      trimMargins.add(last.firstElementChild as HTMLElement);
    }
  }
  return {roots,hide,available,trimMargins};
}
