import { embeddedSpacing } from "./embedded-spacing.ts";
import { localize } from "./localize.ts";
import type { DetailsMode, Hass } from "./types.ts";

type DetailsView = HTMLElement & {
  hass: Hass;
  params: {entityId: string};
  yamlMode: boolean;
  updateComplete?: Promise<unknown>;
};
type Panel = HTMLElement & { header: string; expanded: boolean };

// Keep the header and view as siblings. HA's card-actions and expansion
// panel each add their own inset. Only the header should inherit those.
export class NativeDetails {
  readonly mode: DetailsMode;
  private readonly card: HTMLElement;
  private readonly id: string;
  private readonly header: HTMLElement;
  private readonly panel?: Panel;
  private readonly toggle?: HTMLElement;
  private readonly arrow?: HTMLElement;
  private readonly yaml: HTMLElement;
  private view?: DetailsView;
  private hass: Hass;
  private expanded = false;

  constructor(card: HTMLElement, hass: Hass, id: string, mode: DetailsMode, passive: boolean) {
    this.card = card;
    this.hass = hass;
    this.id = id;
    this.mode = mode;
    const doc = card.ownerDocument;
    this.yaml = doc.createElement("ha-icon-button");
    const icon = doc.createElement("ha-icon");
    icon.setAttribute("icon", "mdi:code-braces");
    this.yaml.append(icon);
    this.yaml.slot = "event";
    this.yaml.addEventListener("keydown", event => event.stopPropagation());
    this.yaml.addEventListener("click", event => {
      event.stopPropagation();
      if (!this.header.inert && this.view) this.setYaml(!this.view.yamlMode);
    });

    if (customElements.get("ha-expansion-panel")) {
      const panel = this.panel = doc.createElement("ha-expansion-panel") as Panel;
      this.header = panel;
      panel.expanded = mode === "expanded";
      panel.addEventListener("expanded-changed", event => {
        if (event.target === panel && !panel.inert) this.show(panel.expanded);
      });
    } else {
      // Some cold dashboards have not loaded the expansion-panel module.
      // Keep using HA buttons without forcing open a dialog or loading editors.
      this.header = doc.createElement("div");
      this.toggle = doc.createElement("ha-button");
      this.toggle.setAttribute("appearance", "plain");
      this.toggle.setAttribute("variant", "neutral");
      this.arrow = doc.createElement("ha-icon");
      this.arrow.slot = "end";
      this.toggle.addEventListener("click", () => {
        if (!this.header.inert) this.show(!this.expanded);
      });
      this.header.append(this.toggle);
    }
    this.header.className = "card-actions";
    this.header.inert = passive;
    card.append(this.header);
    this.update(hass);
    this.show(mode === "expanded");
  }

  update(hass: Hass) {
    this.hass = hass;
    const label = localize(hass, "details");
    if (this.panel) this.panel.header = label;
    if (this.toggle && this.arrow && this.toggle.textContent !== label) {
      this.toggle.replaceChildren(label, this.arrow);
    }
    const yamlLabel = localize(hass, "toggle_yaml");
    if (this.yaml.getAttribute("label") !== yamlLabel) this.yaml.setAttribute("label", yamlLabel);
    if (this.view && this.view.hass !== hass) this.view.hass = hass;
  }

  private show(expanded: boolean) {
    this.expanded = expanded;
    // The Details view supplies its own top inset. Avoid stacking the
    // card-actions bottom inset on top of it. Restore HA's rule on collapse.
    this.header.style.paddingBlockEnd = expanded ? "0px" : "";
    this.toggle?.setAttribute("aria-expanded", String(expanded));
    this.arrow?.setAttribute("icon", expanded ? "mdi:chevron-up" : "mdi:chevron-down");
    if (!expanded) {
      this.yaml.remove();
      this.view?.remove();
      this.view = undefined;
      return;
    }
    if (this.view) return;
    const view = this.view = this.card.ownerDocument.createElement("ha-more-info-details") as DetailsView;
    view.params = {entityId: this.id};
    view.hass = this.hass;
    view.inert = this.header.inert;
    this.setYaml(false);
    this.header.append(this.yaml);
    this.card.append(view);
    embeddedSpacing(view);
  }

  private setYaml(enabled: boolean) {
    const view = this.view!;
    view.yamlMode = enabled;
    this.yaml.setAttribute("aria-pressed", String(enabled));
    if (enabled) {
      // HA normally embeds its YAML editor in a dialog. Here fullscreen
      // belongs to the dashboard. Only update the editor in this instance.
      void view.updateComplete?.then(() => {
        if (this.view !== view || !view.yamlMode || !view.isConnected) return;
        const editor = view.shadowRoot?.querySelector<HTMLElement & {inDialog: boolean}>("ha-yaml-editor");
        if (editor && "inDialog" in editor) editor.inDialog = false;
      });
    }
  }

  disconnect() {
    // A native expand event can arrive after the card changed entities.
    this.header.inert = true;
    this.header.remove();
    this.view?.remove();
    this.view = undefined;
  }
}
