export interface EntityState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
}

export interface Hass {
  states: Record<string, EntityState>;
  entities?: Record<string, unknown>;
  connection?: object & { connected?: boolean };
  connected?: boolean;
  language?: string;
  locale?: { language?: string };
  formatEntityName?: (state: EntityState) => string;
  callWS?: (message: { type: string; entity_id: string }) => Promise<unknown>;
}

export interface CardConfig {
  type?: string;
  entity: string;
  show_name?: boolean;
  [key: string]: unknown;
}

export interface NativeInfo extends HTMLElement {
  hass: Hass;
  entityId: string;
  entry?: unknown;
  editMode: boolean;
}

export interface CardHelpers {
  importMoreInfoControl?: (domain: string) => unknown;
}
