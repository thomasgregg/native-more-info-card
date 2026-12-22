import type { EntityState } from "./types.ts";

interface Router extends HTMLElement {
  stateObj?: EntityState;
  entry?: { capabilities?: { group_entities?: unknown } };
  addController(controller: NativeMembers): void;
  removeController(controller: NativeMembers): void;
}
interface SectionConfig {
  type: string;
  cards?: { type: string; entity?: string; features_position?: string }[];
  disabled?: boolean;
  badges?: unknown[];
  sections?: unknown[];
}
interface Section extends HTMLElement {
  config: SectionConfig;
  preview?: boolean;
}

// HA 20261125 renders the member grid immediately after the routed control.
// Check its native tile configuration against HA's membership sources in
// precedence order. Never walk into the routed control or the member cards.
function memberSection(host: Router): Section | undefined {
  const state = host.stateObj;
  if (!state || "custom_ui_more_info" in state.attributes) return;
  const ids = host.entry?.capabilities?.group_entities ??
    state.attributes.group_entities ?? state.attributes.entity_id;
  if (!Array.isArray(ids) || !ids.length) return;
  const children = Array.from(host.shadowRoot?.children ?? []).filter(el => el.localName !== "style");
  const [control, candidate] = children;
  if (children.length !== 2 || !control.localName.startsWith("more-info-") ||
      candidate.localName !== "hui-section") return;
  const section = candidate as Section;
  const config = section.config;
  if (section.preview || config?.type !== "grid" || config.badges?.length || config.sections?.length ||
      !Array.isArray(config.cards) || !config.cards.length) return;
  const members = new Set(ids);
  if (config.cards.every(card => card?.type === "tile" && card.features_position === "inline" &&
      typeof card.entity === "string" && members.has(card.entity))) return section;
}

// Lit writes the native config back on each router render. Use its public
// controller lifecycle to present a stable disabled copy before the section
// updates. HA retains ownership of layout, visibility and the original config.
export class NativeMembers {
  private host?: Router;
  private hide = false;
  private available = false;
  private applied?: { section: Section; original: SectionConfig; disabled: SectionConfig };

  constructor(private changed: () => void) {}

  update(element: HTMLElement | undefined, hide: boolean): boolean {
    const host = element as Router | undefined;
    if (this.host !== host) {
      this.disconnect();
      if (typeof host?.addController === "function" && typeof host.removeController === "function") {
        this.host = host;
        host.addController(this);
      }
    }
    this.hide = hide;
    this.available = this.sync();
    return this.available;
  }

  hostUpdated() {
    const available = this.sync();
    if (available !== this.available) {
      this.available = available;
      this.changed();
    }
  }

  disconnect() {
    this.host?.removeController(this);
    this.host = undefined;
    this.restore();
  }

  private restore() {
    const old = this.applied;
    if (old && old.section.config === old.disabled) old.section.config = old.original;
    this.applied = undefined;
  }

  private sync(): boolean {
    const section = this.host && memberSection(this.host);
    const old = this.applied;
    if (!section || (section.config.disabled && section.config !== old?.disabled)) {
      this.restore();
      return false;
    }
    if (!this.hide) {
      this.restore();
      return true;
    }
    if (old?.section === section && (section.config === old.original || section.config === old.disabled)) {
      if (section.config !== old.disabled) section.config = old.disabled;
    } else {
      this.restore();
      const original = section.config;
      const disabled = { ...original, disabled: true };
      this.applied = { section, original, disabled };
      section.config = disabled;
    }
    return true;
  }
}
