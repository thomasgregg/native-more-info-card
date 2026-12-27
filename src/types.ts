export interface EntityState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
}

export interface Hass {
  config?: { components?: string[]; state?: string };
  user?: { is_admin?: boolean; id?: string };
  auth?: { external?: { config?: { hasEntityAddTo?: boolean } } };
  states: Record<string, EntityState>;
  entities?: Record<string, unknown>;
  connection?: object & {
    connected?: boolean;
    subscribeEvents?: (
      callback: (event: {data: {action: string; entity_id: string; changes?: object}}) => void,
      event: "entity_registry_updated",
    ) => Promise<() => void | Promise<void>>;
  };
  connected?: boolean;
  themes?: object;
  selectedTheme?: object | null;
  language?: string;
  localize?: (key: string) => string | undefined;
  locale?: { language?: string };
  formatEntityName?: (state: EntityState) => string;
  callApiRaw?: (method: "GET", path: string, parameters?: undefined, headers?: undefined, signal?: AbortSignal) => Promise<Response>;
  callWS?: (message: { type: string; entity_id: string }) => Promise<unknown>;
}

export type DetailsMode = "hidden" | "collapsed" | "expanded";

export interface CardConfig {
  view?: import("./native-views.ts").View;
  details?: DetailsMode;
  type?: string;
  entity: string;
  zoom?: number;
  start_location?: import("./media-location.ts").MediaLocation;
  show_name?: boolean;
  show_navigation?: boolean;
  name?: string;
  show_state?: boolean;
  show_control?: boolean;
  show_buttons?: boolean;
  show_favorites?: boolean;
  show_secondary_controls?: boolean;
  show_members?: boolean;
  show_history?: boolean;
  show_logbook?: boolean;
  [key: string]: unknown;
}

export interface NativeInfo extends HTMLElement {
  hass: Hass;
  entityId: string;
  entry?: unknown;
  editMode: boolean;
}

