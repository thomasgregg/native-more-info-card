// src/embedded-spacing.ts
var rules = /* @__PURE__ */ new WeakMap();
function compensatesInset(routed) {
  const footer = Array.from(routed?.shadowRoot?.children ?? []).find((child2) => child2.matches(".footer"));
  if (!footer) return false;
  const style = getComputedStyle(footer);
  return style.position === "sticky" && parseFloat(style.marginBottom) < 0;
}
function embeddedSpacing(view, routed) {
  const root = view.shadowRoot;
  if (!root || !("adoptedStyleSheets" in root) || !view.matches("ha-more-info-info,ha-more-info-details,ha-more-info-related")) return;
  const doc = view.ownerDocument;
  let sheet = rules.get(doc);
  if (!sheet) {
    const Sheet = doc.defaultView?.CSSStyleSheet;
    if (!Sheet?.prototype.replaceSync) return;
    sheet = new Sheet();
    sheet.replaceSync(`
      :where(.container[data-domain]) > .content,
      :host(ha-more-info-details) > .content,
      :host(ha-more-info-related) > .content {
        padding-bottom: var(--ha-space-6);
      }
    `);
    rules.set(doc, sheet);
  }
  const styles = root.adoptedStyleSheets;
  const applied = styles.includes(sheet);
  if (compensatesInset(routed)) {
    if (applied) root.adoptedStyleSheets = styles.filter((item) => item !== sheet);
  } else if (!applied) {
    root.adoptedStyleSheets = [...styles, sheet];
  }
}

// src/media-location.ts
function mediaId(value) {
  if (typeof value === "string") return value;
  return typeof value === "number" && Number.isSafeInteger(value) ? String(value) : void 0;
}
function safe(value) {
  return !/[\u0000-\u001f]|(?:https?|blob|data|javascript|file):|[?#]|:\/\/[^/]*@|(?:access_token|authsig|signature|token)=/i.test(value);
}
function mediaLocation(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return;
  const item = input;
  const type = item.media_content_type;
  const id = mediaId(item.media_content_id);
  if (typeof type !== "string" || !type.trim() || !safe(type) || id === void 0 || !safe(id)) return;
  const title = typeof item.title === "string" ? item.title.trim() : "";
  return { media_content_type: type, media_content_id: id, ...title && safe(title) ? { title } : {} };
}
function sameLocation(a, b) {
  return a?.media_content_type === b?.media_content_type && a?.media_content_id === b?.media_content_id;
}
function initialPath(location) {
  const root = { media_content_id: void 0, media_content_type: void 0 };
  return location ? [root, { media_content_id: location.media_content_id, media_content_type: location.media_content_type }] : [root];
}

// src/registry-updates.ts
function watchOptions(hass, id, refresh) {
  let active = true;
  let frame;
  const subscription = hass.connection?.subscribeEvents?.(({ data }) => {
    if (!active || data.action !== "update" || data.entity_id !== id || !data.changes || !Object.hasOwn(data.changes, "options") || frame !== void 0) return;
    frame = requestAnimationFrame(() => {
      frame = void 0;
      if (active) refresh();
    });
  }, "entity_registry_updated")?.catch(() => void 0);
  return () => {
    if (!active) return;
    active = false;
    if (frame !== void 0) cancelAnimationFrame(frame);
    void subscription?.then((stop) => stop?.()).catch(() => void 0);
  };
}

// src/numeric-sensor-classes.json
var numeric_sensor_classes_default = [
  "absolute_humidity",
  "apparent_power",
  "aqi",
  "area",
  "atmospheric_pressure",
  "battery",
  "blood_glucose_concentration",
  "carbon_dioxide",
  "carbon_monoxide",
  "conductivity",
  "current",
  "data_rate",
  "data_size",
  "distance",
  "duration",
  "energy",
  "energy_distance",
  "energy_storage",
  "frequency",
  "gas",
  "humidity",
  "illuminance",
  "irradiance",
  "moisture",
  "monetary",
  "nitrogen_dioxide",
  "nitrogen_monoxide",
  "nitrous_oxide",
  "ozone",
  "ph",
  "pm1",
  "pm10",
  "pm25",
  "pm4",
  "power",
  "power_factor",
  "precipitation",
  "precipitation_intensity",
  "pressure",
  "radon",
  "reactive_energy",
  "reactive_power",
  "signal_strength",
  "sound_pressure",
  "speed",
  "sulphur_dioxide",
  "temperature",
  "temperature_delta",
  "volatile_organic_compounds",
  "volatile_organic_compounds_parts",
  "voltage",
  "volume",
  "volume_flow_rate",
  "volume_storage",
  "water",
  "weight",
  "wind_direction",
  "wind_speed"
];

// src/async.ts
async function bounded(promise, ms) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Native component loading timed out")), ms);
      })
    ]);
  } finally {
    if (timer !== void 0) clearTimeout(timer);
  }
}

// src/native-info-loader.ts
var INFO_TAG = "ha-more-info-info";
var NativeInfoLoader = class {
  pending;
  registry;
  timeout;
  constructor(registry, timeout = 8e3) {
    this.registry = registry;
    this.timeout = timeout;
  }
  load() {
    if (this.registry.get(INFO_TAG)) return Promise.resolve();
    if (this.pending) return this.pending;
    this.pending = bounded(this.registry.whenDefined(INFO_TAG), this.timeout).then(() => void 0).finally(() => {
      this.pending = void 0;
    });
    return this.pending;
  }
};

// src/native-views.ts
var views = {
  info: { tag: INFO_TAG, target: "entityId", entry: true },
  media_browser: { minColumns: 12, viewportRows: 4, tag: "ha-media-player-browse", target: "entityId", domain: "media_player", feature: 131072 },
  clean_areas: { tag: "ha-more-info-view-vacuum-clean-areas", target: "params", domain: "vacuum", feature: 16384, refreshOnOptions: true },
  history: { tag: "ha-more-info-history-and-logbook", target: "entityId" },
  details: { tag: "ha-more-info-details", target: "params" },
  related: { tag: "ha-more-info-related", target: "params", entry: true, admin: true },
  add_to: { tag: "ha-more-info-add-to", target: "entityId" },
  voice_assistants: { tag: "ha-more-info-view-voice-assistants", target: "params", entry: true, admin: true }
};
var viewNames = Object.keys(views);
function isView(value) {
  return typeof value === "string" && Object.hasOwn(views, value);
}
function supportsView(view, hass, id) {
  const spec = views[view];
  const domain = id.split(".")[0];
  const admin = hass.user?.is_admin === true;
  if ("admin" in spec && !admin) return false;
  if ("domain" in spec) {
    return domain === spec.domain && !!(Number(hass.states[id]?.attributes.supported_features) & spec.feature);
  }
  if (view === "history") {
    const components = hass.config?.components;
    if (domain === "camera" || domain === "configurator") return false;
    if (!components || components.includes("history")) return true;
    if (!components.includes("logbook") || domain === "counter" || domain === "proximity") return false;
    const attrs = hass.states[id]?.attributes;
    return !!attrs && (domain !== "sensor" || !("unit_of_measurement" in attrs || "state_class" in attrs || numeric_sensor_classes_default.includes(String(attrs.device_class))));
  }
  if (view === "add_to") return admin || hass.auth?.external?.config?.hasEntityAddTo === true;
  if (view === "voice_assistants") return !!hass.entities?.[id];
  return true;
}

// src/native-view-loader.ts
async function navigationRequest(doc, view, hass, id) {
  const win = doc.defaultView;
  const registry = win.customElements;
  const spec = views[view];
  const media = view === "media_browser";
  const voice = view === "voice_assistants";
  if (!media && !voice && view !== "clean_areas") throw new Error("Missing native view");
  const owner = voice ? "entity-registry-settings-editor" : "more-info-" + id.split(".")[0];
  if (!registry.get(owner) && "domain" in spec) {
    const helpers = await win.loadCardHelpers?.();
    helpers?.importMoreInfoControl(spec.domain);
  }
  await registry.whenDefined(owner);
  const control = doc.createElement(owner);
  const action = media ? "_showBrowseMedia" : voice ? "_handleVoiceAssistantsClicked" : "_handleCleanAreas";
  const start = Reflect.get(control, action);
  if (typeof start !== "function") throw new Error("Missing native navigation");
  let request;
  control.addEventListener(media ? "show-dialog" : "show-child-view", (event) => {
    request = event.detail;
  }, { once: true });
  if (voice) Object.assign(control, { hass });
  else {
    Object.assign(control, { stateObj: hass.states[id] });
    if (!media) Object.assign(control, { _i18n: { localize: hass.localize } });
  }
  start.call(control);
  return { request, control };
}
function checkMedia(request, id) {
  const params = request?.dialogParams;
  if (request?.dialogTag !== "dialog-media-player-browse" || params?.entityId !== id || params.action !== "play" || typeof params.mediaPickedCallback !== "function") {
    throw new Error("Incompatible media browser");
  }
  return { dialogTag: request.dialogTag, dialogImport: request.dialogImport, pick: params.mediaPickedCallback };
}
async function locationDialog(doc, hass, id, picked) {
  const { request } = await bounded(navigationRequest(doc, "media_browser", hass, id), 8e3);
  const { dialogTag, dialogImport } = checkMedia(request, id);
  if (!dialogImport) throw new Error("Missing browser importer");
  await bounded(dialogImport(), 8e3);
  if (!doc.defaultView?.customElements.get(dialogTag)) throw new Error("Missing picker");
  return new CustomEvent("show-dialog", { bubbles: true, composed: true, detail: {
    dialogTag,
    dialogImport,
    dialogParams: { entityId: id, action: "pick", accept: ["directory"], mediaPickedCallback: picked }
  } });
}
async function requestView(doc, view, hass, id) {
  const registry = doc.defaultView.customElements;
  const spec = views[view];
  if (view !== "media_browser" && registry.get(spec.tag)) return;
  const { request, control } = await navigationRequest(doc, view, hass, id);
  if (view === "media_browser") {
    const { pick, dialogImport } = checkMedia(request, id);
    const ready = () => registry.get(spec.tag) && registry.get("ha-dialog-header") && registry.get("ha-icon-button-arrow-prev");
    if (!ready()) await dialogImport?.();
    if (!ready()) throw new Error("Missing browser or navigation");
    return (detail, current) => {
      Object.assign(control, { _api: current });
      try {
        return pick(detail);
      } finally {
        Object.assign(control, { _api: void 0 });
      }
    };
  }
  if (request?.viewTag !== spec.tag) throw new Error("Incompatible child view");
  await request.viewImport?.();
  if (!registry.get(spec.tag)) throw new Error("Missing child view");
}
function loadView(doc, view, hass, id) {
  return bounded(requestView(doc, view, hass, id), 8e3);
}

// src/translations/en.ts
var en_default = {
  view: "View",
  zoom: "Zoom",
  info: "More Info (default)",
  start_location: "Starting location",
  media_library: "Media library",
  location_error: "Could not save this location. Choose a browsable folder with a persistent ID.",
  media_title: "Media",
  media_browser: "Media browser",
  clean_areas: "Clean areas",
  history: "History & activity",
  related: "Related",
  add_to: "Add to",
  voice_assistants: "Voice assistants",
  play_error: "Unable to play this item.",
  unavailable_view: "This view is unavailable for this entity or user.",
  details: "Details",
  hidden: "Hidden",
  collapsed: "Collapsed",
  expanded: "Expanded",
  toggle_yaml: "Toggle YAML mode",
  entity: "Entity",
  name: "Name",
  show_navigation: "Show navigation",
  navigation_hint: "When off, the header appears only in subfolders.",
  show_name: "Show name",
  show_state: "Show state",
  show_control: "Show main control",
  show_cover_control: "Show graphical control",
  show_cover_favorites: "Show favorite positions",
  show_buttons: "Show action buttons",
  show_favorites: "Show favorites",
  show_secondary_controls: "Show additional controls",
  show_members: "Show group members",
  show_history: "Show history",
  show_logbook: "Show activity",
  loading: "Loading native controls\u2026",
  starting: "Home Assistant is starting. Not everything may be available yet.",
  missing: "Entity not found",
  incompatible: "Native controls could not be loaded. Open More Info or retry.",
  retry: "Retry",
  open: "Show more information",
  select_entity: "Select an entity in the card editor.",
  no_still: "No camera snapshot available."
};

// src/translations/de.ts
var de_default = {
  view: "Ansicht",
  zoom: "Zoom",
  info: "Detailansicht (Standard)",
  start_location: "Startort",
  media_library: "Mediathek",
  location_error: "Dieser Ort konnte nicht gespeichert werden. W\xE4hle einen Ordner mit einer dauerhaften ID.",
  media_title: "Medien",
  media_browser: "Medienbrowser",
  clean_areas: "Bereiche reinigen",
  history: "Verlauf und Aktivit\xE4t",
  related: "Verkn\xFCpfungen",
  add_to: "Hinzuf\xFCgen zu",
  voice_assistants: "Sprachassistenten",
  play_error: "Wiedergabe nicht m\xF6glich.",
  unavailable_view: "Diese Ansicht ist f\xFCr diese Entit\xE4t oder diesen Benutzer nicht verf\xFCgbar.",
  details: "Details",
  hidden: "Ausgeblendet",
  collapsed: "Eingeklappt",
  expanded: "Ausgeklappt",
  toggle_yaml: "YAML-Modus umschalten",
  entity: "Entit\xE4t",
  name: "Name",
  show_navigation: "Navigation anzeigen",
  navigation_hint: "Wenn deaktiviert, erscheint die Kopfzeile nur in Unterordnern.",
  show_name: "Name anzeigen",
  show_state: "Zustand anzeigen",
  show_control: "Hauptsteuerung anzeigen",
  show_cover_control: "Grafische Steuerung anzeigen",
  show_cover_favorites: "Bevorzugte Positionen anzeigen",
  show_buttons: "Aktionsschaltfl\xE4chen anzeigen",
  show_favorites: "Favoriten anzeigen",
  show_secondary_controls: "Weitere Steuerungen anzeigen",
  show_members: "Gruppenmitglieder anzeigen",
  show_history: "Verlauf anzeigen",
  show_logbook: "Aktivit\xE4t anzeigen",
  loading: "Native Steuerung wird geladen\u2026",
  starting: "Home Assistant startet. M\xF6glicherweise ist noch nicht alles verf\xFCgbar.",
  missing: "Entit\xE4t nicht gefunden",
  incompatible: "Native Steuerung konnte nicht geladen werden. \xD6ffne Detailansicht oder versuche es erneut.",
  retry: "Erneut versuchen",
  open: "Weitere Informationen anzeigen",
  select_entity: "W\xE4hle im Karteneditor eine Entit\xE4t aus.",
  no_still: "Kein Kamerabild verf\xFCgbar."
};

// src/translations/fr.ts
var fr_default = {
  view: "Vue",
  zoom: "Zoom",
  info: "Plus d\u2019informations (par d\xE9faut)",
  start_location: "Emplacement de d\xE9part",
  media_library: "M\xE9diath\xE8que",
  location_error: "Impossible d\u2019enregistrer cet emplacement. Choisissez un dossier avec un identifiant permanent.",
  media_title: "M\xE9dias",
  media_browser: "Navigateur de m\xE9dias",
  clean_areas: "Nettoyer des pi\xE8ces",
  history: "Historique et activit\xE9",
  related: "\xC9l\xE9ments li\xE9s",
  add_to: "Ajouter \xE0",
  voice_assistants: "Assistants vocaux",
  play_error: "Lecture impossible.",
  unavailable_view: "Cette vue est indisponible pour cette entit\xE9 ou cet utilisateur.",
  details: "D\xE9tails",
  hidden: "Masqu\xE9s",
  collapsed: "Repli\xE9s",
  expanded: "D\xE9pli\xE9s",
  toggle_yaml: "Basculer le mode YAML",
  entity: "Entit\xE9",
  name: "Nom",
  show_navigation: "Afficher la navigation",
  navigation_hint: "Si l\u2019option est d\xE9sactiv\xE9e, l\u2019en-t\xEAte n\u2019appara\xEEt que dans les sous-dossiers.",
  show_name: "Afficher le nom",
  show_state: "Afficher l\u2019\xE9tat",
  show_control: "Afficher la commande principale",
  show_cover_control: "Afficher la commande graphique",
  show_cover_favorites: "Afficher les positions favorites",
  show_buttons: "Afficher les boutons d\u2019action",
  show_favorites: "Afficher les favoris",
  show_secondary_controls: "Afficher les commandes suppl\xE9mentaires",
  show_members: "Afficher les membres du groupe",
  show_history: "Afficher l\u2019historique",
  show_logbook: "Afficher l\u2019activit\xE9",
  loading: "Chargement des commandes natives\u2026",
  starting: "Home Assistant d\xE9marre. Certains \xE9l\xE9ments peuvent ne pas encore \xEAtre disponibles.",
  missing: "Entit\xE9 introuvable",
  incompatible: "Impossible de charger les commandes natives. Ouvrez la fen\xEAtre Plus d\u2019informations ou r\xE9essayez.",
  retry: "R\xE9essayer",
  open: "Afficher plus d\u2019informations",
  select_entity: "S\xE9lectionnez une entit\xE9 dans l\u2019\xE9diteur de carte.",
  no_still: "Aucun instantan\xE9 disponible pour cette cam\xE9ra."
};

// src/localize.ts
var translations = { en: en_default, de: de_default, fr: fr_default };
var nativeKeys = {
  starting: "ui.panel.lovelace.warning.starting",
  missing: "ui.card.common.entity_not_found",
  entity: "ui.panel.lovelace.editor.card.generic.entity",
  name: "ui.panel.lovelace.editor.card.generic.name",
  show_name: "ui.panel.lovelace.editor.card.generic.show_name",
  show_state: "ui.panel.lovelace.editor.card.generic.show_state",
  open: "ui.panel.lovelace.cards.show_more_info",
  retry: "ui.common.retry",
  media_browser: "ui.card.media_player.browse_media",
  media_title: "ui.components.media-browser.media-player-browser",
  clean_areas: "ui.dialogs.more_info_control.vacuum.clean_areas",
  related: "ui.dialogs.more_info_control.related",
  add_to: "ui.dialogs.more_info_control.add_to.item",
  voice_assistants: "ui.dialogs.entity_registry.editor.voice_assistants",
  details: "ui.dialogs.more_info_control.details",
  toggle_yaml: "ui.dialogs.more_info_control.toggle_yaml_mode"
};
function languageOf(hass) {
  return (hass?.locale?.language || hass?.language || "en").trim().toLowerCase().replace(/_/g, "-") || "en";
}
function dictionaryMessage(dictionary, key) {
  return dictionary?.[key]?.trim() || en_default[key];
}
function localize(hass, key) {
  const language = languageOf(hass).split("-")[0];
  const dictionary = Object.hasOwn(translations, language) ? translations[language] : void 0;
  const fallback = dictionaryMessage(dictionary, key);
  const nativeKey = nativeKeys[key];
  if (nativeKey && hass?.localize) {
    const native = hass.localize(nativeKey);
    if (typeof native === "string" && native.trim() && native !== nativeKey && !(language !== "en" && dictionary && native === en_default[key] && fallback !== en_default[key])) return native;
  }
  return fallback;
}

// src/native-view-adapter.ts
var MEDIA_VIEWPORT = "min(65dvh, 30rem)";
function createAlternate(body, name, id, hass, pick, current, resumePath, restart, location) {
  const doc = body.ownerDocument;
  const spec = views[name];
  const el = doc.createElement(spec.tag);
  if (!(spec.target in el) || "entry" in spec && !("entry" in el)) throw new Error("Unexpected native view");
  if (spec.target === "params") Object.assign(el, { params: name === "voice_assistants" ? {} : { entityId: id } });
  else Object.assign(el, { entityId: id });
  if (name !== "add_to" && name !== "media_browser") {
    if (!("hass" in el)) throw new Error("Missing HA context");
    el.hass = hass;
  }
  if (name === "details") Object.assign(el, { yamlMode: false });
  if (name === "clean_areas") el.addEventListener("close-child-view", (e) => e.stopPropagation());
  if (name === "voice_assistants") {
    el.addEventListener("entity-entry-updated", (event) => {
      const entry = event.detail;
      if (current() && entry?.entity_id === id) el.entry = entry;
    });
  }
  if (name === "media_browser") {
    if (!pick || !("navigateIds" in el) || !("action" in el)) throw new Error("Missing browser API");
    const browser = el;
    Object.assign(browser, { action: "play", navigateIds: resumePath ?? initialPath(location) });
    let pending2 = true;
    browser.style.height = MEDIA_VIEWPORT;
    const header = doc.createElement("ha-dialog-header");
    header.setAttribute("show-border", "");
    const back = doc.createElement("ha-icon-button-arrow-prev");
    back.slot = "navigationIcon";
    const title = doc.createElement("span");
    title.slot = "title";
    header.append(back, title);
    let showNavigation = true;
    const canGoBack = () => {
      const ids = browser.navigateIds;
      return ids.length > 1 && (showNavigation || !location || ids.length !== 2 || !sameLocation(location, mediaLocation(ids[1])));
    };
    const syncHeader = () => {
      if (!canGoBack()) header.remove();
      else if (header.parentNode !== body) body.prepend(header);
    };
    const updateHeader = (context, name2) => {
      title.textContent = typeof name2 === "string" && name2.trim() ? name2 : localize(context, "media_title");
      syncHeader();
    };
    title.textContent = localize(hass, "media_title");
    back.addEventListener("click", () => {
      const api = current();
      if (!api || !canGoBack()) return;
      const path = browser.navigateIds.slice(0, -1);
      if (pending2 || location && path.length === 1) return restart(path);
      pending2 = true;
      browser.navigateIds = path;
      updateHeader(api);
    });
    browser.addEventListener("media-browsed", (event) => {
      event.stopPropagation();
      const { ids, current: item } = event.detail ?? {};
      if (!browser.isConnected || !Array.isArray(ids) || !ids.length) return;
      if (item && ids !== browser.navigateIds) return;
      pending2 = !item;
      browser.navigateIds = ids;
      updateHeader(current() ?? hass, item?.title);
    });
    browser.addEventListener("media-picked", async (event) => {
      event.stopPropagation();
      const api = current();
      const detail = event.detail;
      const contentId = mediaId(detail?.item?.media_content_id);
      if (!api || !browser.isConnected || contentId === void 0 || typeof detail.item.media_content_type !== "string") return;
      const selection = contentId === detail.item.media_content_id ? detail : { ...detail, item: { ...detail.item, media_content_id: contentId } };
      try {
        await pick(selection, api);
      } catch {
        if (current()) browser.dispatchEvent(new CustomEvent("hass-notification", {
          detail: { message: localize(api, "play_error") },
          bubbles: true,
          composed: true
        }));
      }
    });
    browser.addEventListener("close-dialog", (e) => e.stopPropagation());
    return {
      element: browser,
      updateOptions(config) {
        showNavigation = config.show_navigation !== false;
        syncHeader();
      }
    };
  }
  return { element: el };
}

// src/card-name.ts
function entityName(hass, id) {
  const entity = hass.states?.[id];
  return entity ? hass.formatEntityName?.(entity) || (typeof entity.attributes.friendly_name === "string" && entity.attributes.friendly_name || id) : id;
}
function cardName(config, hass) {
  return config.show_name === true ? config.name?.trim() || entityName(hass, config.entity) : "";
}

// src/camera-preview.ts
var CameraPreview = class {
  request = new AbortController();
  url;
  image;
  constructor(parent, hass, id, unavailable) {
    this.image = parent.ownerDocument.createElement("img");
    this.image.alt = entityName(hass, id);
    this.image.setAttribute("width", "100%");
    this.image.hidden = true;
    parent.append(this.image);
    const signal = this.request.signal;
    this.image.onload = () => {
      if (!signal.aborted) this.image.hidden = false;
    };
    this.image.onerror = () => {
      if (!signal.aborted) unavailable();
    };
    void this.load(hass, id, signal).catch(() => {
      if (!signal.aborted) unavailable();
    });
  }
  async load(hass, id, signal) {
    const response = await hass.callApiRaw?.("GET", "camera_proxy/" + id, void 0, void 0, signal);
    if (!response?.ok) throw new Error("No camera image");
    const still = await response.blob();
    if (signal.aborted) return;
    if (!still.size || !still.type.startsWith("image/")) throw new Error("Invalid camera image");
    this.url = URL.createObjectURL(still);
    this.image.src = this.url;
  }
  disconnect() {
    this.request.abort();
    this.image.onload = this.image.onerror = null;
    this.image.remove();
    this.image.removeAttribute("src");
    if (this.url) URL.revokeObjectURL(this.url);
  }
};

// src/visibility.ts
var VISIBILITY_OPTIONS = [
  "show_name",
  "show_navigation",
  "show_state",
  "show_control",
  "show_buttons",
  "show_favorites",
  "show_secondary_controls",
  "show_members",
  "show_history",
  "show_logbook"
];
function optionEnabled(config, option) {
  return config[option] ?? option !== "show_name";
}

// src/config.ts
var DETAILS_MODES = ["hidden", "collapsed", "expanded"];
var DEFAULT_ZOOM = 100;
function isZoom(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}
function isDetailsMode(value) {
  return DETAILS_MODES.some((mode) => mode === value);
}
function isEntityId(value) {
  return typeof value === "string" && /^[a-z0-9_]+\.[a-z0-9_]+$/.test(value);
}
function validateConfig(input, allowPickerDraft = false) {
  if (!input || typeof input !== "object") throw new Error("Specify an entity.");
  const config = input;
  if (!isEntityId(config.entity) && !(allowPickerDraft && config.entity === "")) throw new Error("Specify a valid entity ID.");
  if (config.view !== void 0 && !isView(config.view)) throw new Error("Unknown native card view.");
  for (const option of VISIBILITY_OPTIONS) {
    if (config[option] !== void 0 && typeof config[option] !== "boolean") throw new Error(`${option} must be a boolean.`);
  }
  if (config.name !== void 0 && typeof config.name !== "string") throw new Error("name must be a string.");
  if (config.zoom !== void 0 && !isZoom(config.zoom)) {
    throw new Error("zoom must be a positive whole percentage.");
  }
  if (config.details !== void 0 && !isDetailsMode(config.details)) {
    throw new Error("details must be hidden, collapsed or expanded.");
  }
  if (config.start_location !== void 0) {
    const location = mediaLocation(config.start_location);
    if (!location) throw new Error("start_location requires a media_content_type and a persistent media_content_id.");
    return { ...config, start_location: location };
  }
  return { ...config };
}

// src/entity-suggestion.ts
var dimmable = /* @__PURE__ */ new Set(["brightness", "color_temp", "white", "hs", "xy", "rgb", "rgbw", "rgbww"]);
var shades = /* @__PURE__ */ new Set(["blind", "shade", "shutter", "curtain"]);
function available(hass, id) {
  const state = hass.states[id];
  if (!isEntityId(id) || !state || state.entity_id !== id || !state.state || state.state === "unknown" || state.state === "unavailable" || !state.attributes || state.attributes.restored || "custom_ui_more_info" in state.attributes)
    return void 0;
  return state;
}
function entitySuggestion(hass, id) {
  return available(hass, id) ? { config: { type: "custom:native-more-info-card", entity: id } } : null;
}
function suitableExample(hass, id) {
  const domain = id.split(".", 1)[0];
  if (!["light", "cover", "climate", "fan"].includes(domain)) return false;
  const state = available(hass, id);
  if (!state) return false;
  const entry = hass.entities?.[id];
  const a = state.attributes;
  if (entry?.hidden || entry?.entity_category || entry?.platform === "group" || Array.isArray(entry?.capabilities?.group_entities) || Array.isArray(a.group_entities) || Array.isArray(a.entity_id)) return false;
  if (domain === "light") {
    return Array.isArray(a.supported_color_modes) && a.supported_color_modes.some((mode) => dimmable.has(mode));
  }
  const flags = a.supported_features;
  if (typeof flags !== "number" || !Number.isSafeInteger(flags) || flags <= 0) return false;
  if (domain === "cover") return typeof a.device_class === "string" && shades.has(a.device_class) && (flags & 4) !== 0;
  if (domain === "climate") return (flags & 3) !== 0;
  return domain === "fan" && (flags & 1) !== 0;
}
function defaultEntity(hass, unused, used) {
  if (!hass) return "";
  const first = unused ?? (used === void 0 ? Object.keys(hass.states) : []);
  const matches = (id) => suitableExample(hass, id);
  return first.find(matches) ?? used?.find(matches) ?? "";
}

// src/native-exceptions.ts
function minimumColumns(config, singleGraphic = false) {
  const view = config?.view ?? "info";
  const spec = views[view];
  if ("minColumns" in spec) return spec.minColumns;
  if (view !== "info") return 6;
  if (singleGraphic) return 4;
  const domain = config?.entity.split(".")[0];
  return domain === "conversation" || domain === "media_player" ? 12 : 6;
}

// src/card-layout.ts
function suppliesTitleSpacing(view) {
  if (!view) return false;
  if (view.localName === "ha-dialog-header") return view.getBoundingClientRect().height > 0;
  const padded = (element) => {
    const style = getComputedStyle(element);
    return style.display !== "none" && style.display !== "contents" && parseFloat(style.paddingBlockStart) > 0;
  };
  if (padded(view)) return true;
  const first = view.shadowRoot?.firstElementChild;
  const content = first?.matches(".container") ? first.firstElementChild : first;
  return !!content?.matches(".content") && padded(content);
}
var CARD_SIZE_UNIT = 50;
var UNMEASURED_CARD_SIZE = 6;
var PICKER_MAX_ROWS = 8;
var SECTION_COLUMNS = 12;
function pickerCardSize(rows) {
  return ((rows - 0.5) * 64 - 8) / CARD_SIZE_UNIT;
}
function cardSize(height) {
  return height && height > 0 ? Math.max(1, Math.ceil(height / CARD_SIZE_UNIT)) : UNMEASURED_CARD_SIZE;
}
function contentRows(height, rowHeight = 56, rowGap = 8) {
  return Math.max(1, Math.ceil((height + rowGap) / (rowHeight + rowGap)));
}
function gridOptions(minRows, minColumns = 6) {
  return { columns: SECTION_COLUMNS, min_columns: minColumns, rows: "auto", ...minRows === void 0 ? {} : { min_rows: minRows } };
}
function scaledMinimumColumns(columns, scale) {
  const scaled = scale < 1 ? 1 + Math.ceil((columns - 1) * scale) : Math.ceil(columns * scale);
  return Math.min(SECTION_COLUMNS, scaled);
}
function pixels(value, fallback) {
  const match = value.trim().match(/^(\d+(?:\.\d+)?)px$/);
  return match ? Number(match[1]) : fallback;
}
function gridMetrics(element) {
  const style = getComputedStyle(element);
  return {
    row: pixels(style.getPropertyValue("--row-height"), 56) || 56,
    gap: pixels(style.getPropertyValue("--row-gap"), 8)
  };
}
function requestedRows(config) {
  const grid = config.grid_options;
  const legacy = config.layout_options;
  const rows = grid ? grid.rows : legacy?.grid_rows;
  if (typeof rows !== "number" || !Number.isFinite(rows) || rows <= 0) return void 0;
  const min = grid ? grid.min_rows : legacy?.grid_min_rows;
  const max = grid ? grid.max_rows : legacy?.grid_max_rows;
  return Math.max(
    min && Number.isFinite(min) ? min : 1,
    Math.min(rows, max && Number.isFinite(max) ? max : rows)
  );
}
function intrinsicHeight(shell, scale) {
  const first = shell.querySelector(":scope > :not([hidden])");
  const last = shell.lastElementChild;
  if (!first || !last) return shell.getBoundingClientRect().height;
  const style = getComputedStyle(shell);
  const edges = parseFloat(style.borderBlockStartWidth) + parseFloat(style.borderBlockEndWidth) + parseFloat(style.paddingBlockStart) + parseFloat(style.paddingBlockEnd);
  return last.getBoundingClientRect().bottom - first.getBoundingClientRect().top + edges * scale;
}
function fitGraphic(height, surface, requested, { row, gap }) {
  const overhead = Math.max(0, height - surface);
  const minRows = Math.max(2, contentRows(overhead + row, row, gap));
  const rows = Math.max(minRows, requested ?? minRows);
  return { minRows, target: requested === void 0 ? void 0 : rows * (row + gap) - gap - overhead };
}
function fitSurface(height, surface, minimum, requested, { row, gap }, minimumScale = 1) {
  const overhead = Math.max(0, height - surface);
  const span = (rows) => rows * (row + gap) - gap;
  const minimumHeight = span(minimum) * minimumScale;
  const floor = Math.min(surface, minimumHeight);
  return {
    minRows: contentRows(overhead + floor, row, gap),
    target: requested === void 0 ? void 0 : Math.max(minimumHeight, Math.floor(span(requested) - overhead))
  };
}

// src/layout-preview-bridge.ts
var measurements = /* @__PURE__ */ new WeakMap();
var probes = /* @__PURE__ */ new Set();
var reports = /* @__PURE__ */ new WeakMap();
var MAX_PROBES = 64;
function parentConfig(card) {
  const parent = card.parentElement;
  const config = parent?.localName === "hui-card" ? parent.config : void 0;
  return config && typeof config === "object" ? config : void 0;
}
function isProbe(card) {
  return card.preview === true && !card.isConnected && !card.layout && card.parentElement?.localName === "hui-card" && !card.parentElement.isConnected;
}
function isDialogPreview(card) {
  if (!card.isConnected || card.preview !== true || card.layout !== "grid") return false;
  let element = card;
  while (element) {
    if (element.localName === "hui-dialog-edit-card") return true;
    element = element.parentElement || (element.getRootNode().host ?? null);
  }
  return false;
}
function currentSize(key) {
  const measurement = measurements.get(key);
  const source = measurement?.source.deref();
  if (!source || !isDialogPreview(source) || parentConfig(source) !== key) return void 0;
  return measurement?.size;
}
function track(card) {
  let found = false;
  for (const ref of probes) {
    const probe = ref.deref();
    if (!probe || !isProbe(probe)) probes.delete(ref);
    else if (probe === card) found = true;
  }
  if (!found) {
    if (probes.size >= MAX_PROBES) probes.delete(probes.values().next().value);
    probes.add(new WeakRef(card));
  }
}
function notify(key) {
  const size = currentSize(key);
  for (const ref of probes) {
    const probe = ref.deref();
    if (!probe || !isProbe(probe)) {
      probes.delete(ref);
      continue;
    }
    if (parentConfig(probe) !== key) continue;
    const previous = reports.get(probe);
    if (previous?.key === key && previous.size === size) continue;
    reports.set(probe, { key, size });
    probe.dispatchEvent(new CustomEvent("card-updated", { bubbles: true, composed: true }));
  }
}
function readPreviewSize(card) {
  if (typeof WeakRef === "undefined" || !isProbe(card)) return void 0;
  const key = parentConfig(card);
  if (!key) return void 0;
  track(card);
  const size = currentSize(key);
  reports.set(card, { key, size });
  return size;
}
function publishPreviewSize(card, input, size) {
  if (typeof WeakRef === "undefined" || !input || !isDialogPreview(card) || parentConfig(card) !== input) return;
  const current = measurements.get(input);
  if (current?.source.deref() === card && current.size.rows === size.rows && current.size.minRows === size.minRows && current.size.minColumns === size.minColumns) return;
  measurements.set(input, { source: new WeakRef(card), size });
  queueMicrotask(() => notify(input));
  requestAnimationFrame(() => notify(input));
}
function releasePreviewSize(card, input) {
  if (!input || measurements.get(input)?.source.deref() !== card) return;
  measurements.delete(input);
  queueMicrotask(() => notify(input));
}
function previewGridOptions(rows, minColumns = 6) {
  return { ...gridOptions(Math.min(rows, PICKER_MAX_ROWS), minColumns), ...rows >= PICKER_MAX_ROWS ? { max_rows: PICKER_MAX_ROWS } : {} };
}
function previewCardSize(rows) {
  return pickerCardSize(Math.min(rows, PICKER_MAX_ROWS));
}

// src/visibility-preview-bridge.ts
var reports2 = /* @__PURE__ */ new WeakMap();
function cardHost(node, tag) {
  let el = node;
  while (el) {
    if (el.localName === tag) return el;
    el = el.parentElement || (el.getRootNode().host ?? null);
  }
}
var dialogOf = (node) => cardHost(node, "hui-dialog-edit-card");
var eventName = "native-more-info-visibility-changed";
function publishVisibility(card, entity, roles2) {
  const dialog = dialogOf(card);
  if (!dialog || !card.isConnected) return;
  const options = VISIBILITY_OPTIONS.filter((option) => roles2.has(option));
  const old = reports2.get(dialog);
  if (old?.source.deref() === card && old.entity === entity && old.options.join() === options.join()) return;
  reports2.set(dialog, { source: new WeakRef(card), entity, options });
  dialog.dispatchEvent(new Event(eventName));
}
function clearVisibility(card) {
  const dialog = dialogOf(card);
  if (!dialog || reports2.get(dialog)?.source.deref() !== card) return;
  reports2.delete(dialog);
  dialog.dispatchEvent(new Event(eventName));
}
function readVisibility(editor, entity) {
  const dialog = dialogOf(editor);
  const report = dialog && reports2.get(dialog);
  const source = report?.source.deref();
  if (report?.entity === entity && source?.isConnected && dialogOf(source) === dialog) return report.options;
}
function watchVisibility(editor, callback) {
  const dialog = dialogOf(editor);
  dialog?.addEventListener(eventName, callback);
  return () => dialog?.removeEventListener(eventName, callback);
}

// src/native-details.ts
var NativeDetails = class {
  mode;
  card;
  id;
  header;
  panel;
  toggle;
  arrow;
  yaml;
  view;
  hass;
  expanded = false;
  constructor(card, hass, id, mode, passive) {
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
    this.yaml.addEventListener("keydown", (event) => event.stopPropagation());
    this.yaml.addEventListener("click", (event) => {
      event.stopPropagation();
      if (!this.header.inert && this.view) this.setYaml(!this.view.yamlMode);
    });
    if (customElements.get("ha-expansion-panel")) {
      const panel = this.panel = doc.createElement("ha-expansion-panel");
      this.header = panel;
      panel.expanded = mode === "expanded";
      panel.addEventListener("expanded-changed", (event) => {
        if (event.target === panel && !panel.inert) this.show(panel.expanded);
      });
    } else {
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
  update(hass) {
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
  show(expanded) {
    this.expanded = expanded;
    this.header.style.paddingBlockEnd = expanded ? "0px" : "";
    this.toggle?.setAttribute("aria-expanded", String(expanded));
    this.arrow?.setAttribute("icon", expanded ? "mdi:chevron-up" : "mdi:chevron-down");
    if (!expanded) {
      this.yaml.remove();
      this.view?.remove();
      this.view = void 0;
      return;
    }
    if (this.view) return;
    const view = this.view = this.card.ownerDocument.createElement("ha-more-info-details");
    view.params = { entityId: this.id };
    view.hass = this.hass;
    view.inert = this.header.inert;
    this.setYaml(false);
    this.header.append(this.yaml);
    this.card.append(view);
    embeddedSpacing(view);
  }
  setYaml(enabled) {
    const view = this.view;
    view.yamlMode = enabled;
    this.yaml.setAttribute("aria-pressed", String(enabled));
    if (enabled) {
      void view.updateComplete?.then(() => {
        if (this.view !== view || !view.yamlMode || !view.isConnected) return;
        const editor = view.shadowRoot?.querySelector("ha-yaml-editor");
        if (editor && "inDialog" in editor) editor.inDialog = false;
      });
    }
  }
  disconnect() {
    this.header.inert = true;
    this.header.remove();
    this.view?.remove();
    this.view = void 0;
  }
};

// src/native-roles.ts
var roles = {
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
  "ha-more-info-logbook": "show_logbook"
};
var direct = (root, selector) => Array.from(root?.children ?? []).find((el) => el.matches(selector));
function nativeRouter(view) {
  return direct(direct(direct(view.shadowRoot, ".container"), ".content"), "more-info-content");
}
function routedElement(view) {
  const content = nativeRouter(view);
  return Array.from(content?.shadowRoot?.children ?? []).find((el) => el.localName.startsWith("more-info-"));
}
function trailingSummaryRow(router, entity, hide, hidingMembers) {
  if (!router?.shadowRoot || !router.parentElement || "custom_ui_more_info" in entity.attributes || "custom_ui_state_card" in entity.attributes) return;
  const rows = Array.from(router.parentElement.children);
  if (rows.pop() !== router || rows[0]?.localName !== "state-card-content") return;
  let index = 1;
  if (rows[index]?.localName === "ha-more-info-history") index++;
  if (rows[index]?.localName === "ha-more-info-logbook") index++;
  if (index !== rows.length) return;
  const root = router.shadowRoot;
  if (Array.from(root.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) return;
  const children = Array.from(root.children).filter((el) => el.localName !== "style");
  const [control, grid] = children;
  if (control && (control.localName !== "more-info-default" || !control.shadowRoot || control.shadowRoot.childElementCount || control.shadowRoot.textContent?.trim() || control.childNodes.length)) return;
  if (children.length > 2 || grid && (!hidingMembers || grid.localName !== "hui-section" || !grid.hasAttribute("hidden"))) return;
  let last = rows.length - 1;
  while (last >= 0 && hide.has(rows[last])) last--;
  if (last >= 0 && (grid || last < rows.length - 1)) return rows[last];
}
function inspectNativeRoles(view, config, entity) {
  const root = view.shadowRoot;
  const content = direct(direct(root, ".container"), ".content");
  const router = direct(content, "more-info-content");
  const routed = routedElement(view);
  const roots = [root, router?.shadowRoot, routed?.shadowRoot];
  const hide = /* @__PURE__ */ new Set();
  const available2 = /* @__PURE__ */ new Set(["show_name"]);
  if (entity.attributes.custom_ui_more_info) return { roots, hide, available: available2 };
  function actionRow(el) {
    if (el.localName !== "div") return;
    const children = Array.from(el.children);
    if (!children.length) return;
    const directControls = el.parentElement?.matches("div.controls") && el.parentElement.parentNode === routed?.shadowRoot;
    if (el.matches(".actions") && (routed?.localName === "more-info-timer" && directControls || routed?.localName === "more-info-counter" && el.parentNode === routed.shadowRoot) && children.every((child2) => child2.localName === "ha-button")) return "show_buttons";
    if (el.matches(".buttons") && directControls && children.length === 1) {
      if (routed?.localName === "more-info-fan" && children[0].localName === "ha-outlined-icon-button") return "show_buttons";
      if (["more-info-vacuum", "more-info-lawn_mower"].includes(routed?.localName ?? "") && children[0].localName === "ha-control-button-group" && children[0].children.length && Array.from(children[0].children).every((child2) => child2.localName === "ha-control-button")) return "show_buttons";
    }
  }
  const trimMargins = /* @__PURE__ */ new Set();
  function consider(el) {
    const role = roles[el.localName] ?? actionRow(el);
    if (!role) return;
    if (role === "show_secondary_controls" && !el.childElementCount && !el.textContent?.trim()) {
      hide.add(el);
      return;
    }
    available2.add(role);
    if (!optionEnabled(config, role)) hide.add(el);
  }
  for (const el of Array.from(content?.children ?? [])) consider(el);
  function visit(parent) {
    for (const el of Array.from(parent.children)) {
      consider(el);
      if (["div", "section", "span"].includes(el.localName)) visit(el);
    }
  }
  if (routed?.shadowRoot) visit(routed.shadowRoot);
  const controls = direct(routed?.shadowRoot, "div.controls");
  if (controls) {
    const next = controls.nextElementSibling;
    const menu = next?.matches("div:not([class])") && next.childElementCount === 1 && !next.textContent?.trim() ? next.firstElementChild : next;
    const endsWithHiddenMenu = !!next && !next.nextElementSibling && menu?.localName === "ha-more-info-control-select-container" && hide.has(menu);
    if (endsWithHiddenMenu) trimMargins.add(controls);
    const last = Array.from(controls.children).reverse().find((el) => !hide.has(el));
    if (last?.nextElementSibling && last.matches(
      "ha-state-control-fan-speed, ha-duration-input, ha-icon-button-group, div.actions"
    )) {
      trimMargins.add(last);
    }
    if (last && endsWithHiddenMenu && last.matches("div.buttons") && actionRow(last) === "show_buttons" && last.firstElementChild?.localName === "ha-outlined-icon-button") {
      trimMargins.add(last);
      trimMargins.add(last.firstElementChild);
    }
  }
  return { roots, hide, available: available2, trimMargins };
}

// src/native-members.ts
function memberSection(host) {
  const state = host.stateObj;
  if (!state || "custom_ui_more_info" in state.attributes) return;
  const ids = host.entry?.capabilities?.group_entities ?? state.attributes.group_entities ?? state.attributes.entity_id;
  if (!Array.isArray(ids) || !ids.length) return;
  const children = Array.from(host.shadowRoot?.children ?? []).filter((el) => el.localName !== "style");
  const [control, candidate] = children;
  if (children.length !== 2 || !control.localName.startsWith("more-info-") || candidate.localName !== "hui-section") return;
  const section = candidate;
  const config = section.config;
  if (section.preview || config?.type !== "grid" || config.badges?.length || config.sections?.length || !Array.isArray(config.cards) || !config.cards.length) return;
  const members = new Set(ids);
  if (config.cards.every((card) => card?.type === "tile" && card.features_position === "inline" && typeof card.entity === "string" && members.has(card.entity))) return section;
}
var NativeMembers = class {
  constructor(changed) {
    this.changed = changed;
  }
  host;
  hide = false;
  available = false;
  applied;
  update(element, hide) {
    const host = element;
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
    const available2 = this.sync();
    if (available2 !== this.available) {
      this.available = available2;
      this.changed();
    }
  }
  disconnect() {
    this.host?.removeController(this);
    this.host = void 0;
    this.restore();
  }
  restore() {
    const old = this.applied;
    if (old && old.section.config === old.disabled) old.section.config = old.original;
    this.applied = void 0;
  }
  sync() {
    const section = this.host && memberSection(this.host);
    const old = this.applied;
    if (!section || section.config.disabled && section.config !== old?.disabled) {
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
};

// src/native-scroll-boundary.ts
var NativeScrollBoundary = class {
  constructor(refresh) {
    this.refresh = refresh;
  }
  chat;
  observer;
  waiting = /* @__PURE__ */ new WeakSet();
  patched = /* @__PURE__ */ new Map();
  active = true;
  update(routed) {
    if (!this.active) return;
    const chat = routed?.localName === "more-info-conversation" ? routed.shadowRoot?.querySelector("ha-assist-chat") ?? void 0 : void 0;
    if (chat !== this.chat) {
      this.clear();
      this.chat = chat;
    }
    if (!chat) return;
    if (!chat.shadowRoot) {
      if (!customElements.get(chat.localName) && !this.waiting.has(chat)) {
        this.waiting.add(chat);
        const ref = new WeakRef(this);
        void customElements.whenDefined(chat.localName).then(() => ref.deref()?.refresh());
      }
      return;
    }
    if (!this.observer) {
      this.observer = new MutationObserver(() => this.reconcile());
      this.observer.observe(chat.shadowRoot, { childList: true, subtree: true });
    }
    this.reconcile();
  }
  restore(el) {
    const patch = this.patched.get(el);
    if (!patch) return;
    if (Object.getOwnPropertyDescriptor(el, "scrollIntoView")?.value === patch.wrapped) {
      if (patch.original) Object.defineProperty(el, "scrollIntoView", patch.original);
      else Reflect.deleteProperty(el, "scrollIntoView");
    }
    this.patched.delete(el);
  }
  reconcile() {
    const messages = this.chat?.shadowRoot?.querySelector(".messages");
    const targets = new Set(Array.from(messages?.querySelectorAll(":scope > .message-container > .message") ?? []));
    for (const el of this.patched.keys()) if (!targets.has(el)) this.restore(el);
    if (!messages) return;
    for (const el of targets) {
      if (this.patched.has(el)) continue;
      const native = el.scrollIntoView;
      const original = Object.getOwnPropertyDescriptor(el, "scrollIntoView");
      if (typeof native !== "function" || original && !original.configurable) continue;
      const wrapped = function(options) {
        if (typeof options !== "object" || options === null || options.block !== "start" || options.behavior !== "smooth" || this !== el || !messages.contains(el)) {
          native.call(this, options);
          return;
        }
        if (messages.scrollHeight <= messages.clientHeight) return;
        const top = el.getBoundingClientRect().top - messages.getBoundingClientRect().top - messages.clientTop + messages.scrollTop - (parseFloat(getComputedStyle(messages).scrollPaddingTop) || 0) - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
        messages.scrollTo({ top, behavior: options.behavior });
      };
      Object.defineProperty(el, "scrollIntoView", { configurable: true, writable: true, value: wrapped });
      this.patched.set(el, { original, wrapped });
    }
  }
  clear() {
    this.observer?.disconnect();
    this.observer = void 0;
    for (const el of this.patched.keys()) this.restore(el);
    this.chat = void 0;
  }
  disconnect() {
    this.active = false;
    this.clear();
  }
};

// src/cover-visibility.ts
var COVER = { open: 1, close: 2, position: 4, stop: 8, openTilt: 16, closeTilt: 32, stopTilt: 64, tilt: 128 };
var coverFeatures = (entity) => {
  const value = entity?.attributes.supported_features;
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : void 0;
};
var has = (features, mask) => Boolean(features & mask);
var buttonMask = COVER.open | COVER.close | COVER.stop | COVER.openTilt | COVER.closeTilt | COVER.stopTilt;
var positionMask = COVER.open | COVER.close | COVER.position | COVER.stop;
var tiltMask = COVER.openTilt | COVER.closeTilt | COVER.stopTilt | COVER.tilt;
function discoverCoverOptions(entity, registry) {
  const result = ["show_name"];
  result.push("show_state", "show_control");
  const f = coverFeatures(entity);
  if (f === void 0) return result;
  if (has(f, buttonMask)) result.push("show_buttons");
  if (has(f, COVER.position | COVER.tilt) && registry !== null) result.push("show_favorites");
  return result;
}
function coverHasBothModes(entity) {
  const f = coverFeatures(entity);
  return f !== void 0 && has(f, positionMask) && has(f, tiltMask);
}
function effectiveVisibility(config, entity) {
  const showButtons = optionEnabled(config, "show_buttons") || coverFeatures(entity) === void 0;
  return {
    state: optionEnabled(config, "show_state"),
    control: optionEnabled(config, "show_control"),
    buttons: showButtons,
    favorites: optionEnabled(config, "show_favorites")
  };
}
var COVER_ROLES = {
  state: "ha-more-info-state-header",
  main: ".main-control",
  control: "ha-state-control-cover",
  buttons: "ha-more-info-cover-buttons",
  favorites: "ha-more-info-cover-favorite-positions"
};
function child(root, selector) {
  return Array.from(root.children).find((el) => el.matches(selector));
}
function coverParts(root) {
  const controls = child(root, ".controls");
  const main = controls && child(controls, COVER_ROLES.main);
  return {
    state: child(root, COVER_ROLES.state),
    main,
    controls,
    control: main && child(main, COVER_ROLES.control),
    buttons: controls && child(controls, COVER_ROLES.buttons),
    favorites: controls && child(controls, COVER_ROLES.favorites)
  };
}
var coverProfile = {
  options: discoverCoverOptions,
  inspect(view, config, entity) {
    const root = view.shadowRoot;
    if (!root) return { roots: [], hide: /* @__PURE__ */ new Set() };
    const container = child(root, ".container") ?? root;
    const content = child(container, ".content");
    const router = content && child(content, "more-info-content");
    const contentRoot = router?.shadowRoot;
    const cover = contentRoot && child(contentRoot, "more-info-cover");
    const coverRoot = cover?.shadowRoot;
    const roots = [root, contentRoot, coverRoot];
    if (!coverRoot) return { roots, hide: /* @__PURE__ */ new Set() };
    const parts = coverParts(coverRoot);
    if (!parts.state || !parts.control || !parts.main || !parts.buttons || !parts.controls) {
      return { roots, hide: /* @__PURE__ */ new Set() };
    }
    const v = effectiveVisibility(config, entity);
    const hide = /* @__PURE__ */ new Set();
    if (!v.state) hide.add(parts.state);
    if (!v.control) {
      const retainMode = coverHasBothModes(entity) && (v.buttons || v.favorites && !!parts.favorites);
      hide.add(retainMode ? parts.control : parts.main);
    }
    if (!v.buttons) hide.add(parts.buttons);
    if (!v.favorites && parts.favorites) hide.add(parts.favorites);
    const only = (root2, element) => Array.from(root2.children).every((el) => el === element || el.localName === "style" || hide.has(el));
    const favoritesExpected = v.favorites && discoverCoverOptions(entity, view.entry).includes("show_favorites");
    const singleGraphic = v.control && !v.state && !v.buttons && !favoritesExpected && !coverHasBothModes(entity) && content && contentRoot && cover && router && only(container, content) && only(content, router) && only(contentRoot, cover) && only(coverRoot, parts.controls) && only(parts.controls, parts.main) && only(parts.main, parts.control) ? parts.main : void 0;
    return { roots, hide, singleGraphic, constrain: /* @__PURE__ */ new Set([parts.main]), trimStacks: /* @__PURE__ */ new Set([parts.controls]) };
  }
};

// src/visibility-registry.ts
var profiles = /* @__PURE__ */ new Map([["cover", coverProfile]]);
function visibilityProfile(entity) {
  if (!entity || entity.attributes.custom_ui_more_info) return void 0;
  return profiles.get(entity.entity_id.split(".")[0]);
}
function discoverOptions(entity, registry) {
  return entity ? visibilityProfile(entity)?.options(entity, registry) ?? ["show_name"] : ["show_name"];
}

// src/native-visibility.ts
var NativeVisibility = class {
  constructor(view, discovered, onGraphic) {
    this.view = view;
    this.discovered = discovered;
    this.onGraphic = onGraphic;
    this.observer = new MutationObserver(() => this.schedule());
    this.view.addEventListener("section-visibility-changed", this.sectionChanged);
  }
  config;
  entity;
  observer;
  members = new NativeMembers(() => this.schedule());
  scrollBoundary = new NativeScrollBoundary(() => this.schedule());
  watched = /* @__PURE__ */ new Set();
  hidden = /* @__PURE__ */ new Map();
  constrained = /* @__PURE__ */ new Map();
  trimmed = /* @__PURE__ */ new Map();
  active = true;
  graphic;
  queued = false;
  waiting = /* @__PURE__ */ new WeakSet();
  // A grid can become hidden after the router renders, without changing
  // its children. Recheck the margin when HA commits the visibility change.
  sectionChanged = () => this.schedule();
  update(config, entity) {
    this.config = config;
    this.entity = entity;
    this.schedule();
  }
  disconnect() {
    this.active = false;
    this.view.removeEventListener("section-visibility-changed", this.sectionChanged);
    this.members.disconnect();
    this.scrollBoundary.disconnect();
    this.observer.disconnect();
    this.watched.clear();
    this.restoreAll();
    this.graphic = void 0;
  }
  reconcile(applied, next, property, value) {
    for (const [el, old] of applied) if (!next.has(el)) {
      if (old.value) el.style.setProperty(property, old.value, old.priority);
      else el.style.removeProperty(property);
      applied.delete(el);
    }
    for (const el of next) if (!applied.has(el)) {
      applied.set(el, { value: el.style.getPropertyValue(property), priority: el.style.getPropertyPriority(property) });
      el.style.setProperty(property, value, "important");
    }
  }
  restoreAll() {
    this.reconcile(this.hidden, /* @__PURE__ */ new Set(), "display", "none");
    this.reconcile(this.constrained, /* @__PURE__ */ new Set(), "max-width", "100%");
    this.reconcile(this.trimmed, /* @__PURE__ */ new Set(), "margin-bottom", "0");
  }
  schedule() {
    if (!this.active || this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      if (this.active) this.apply();
    });
  }
  watch(roots) {
    const next = new Set(roots.filter((root) => !!root));
    if (next.size === this.watched.size && [...next].every((root) => this.watched.has(root))) return;
    this.observer.disconnect();
    this.watched = next;
    for (const root of next) this.observer.observe(root, { childList: true, subtree: true });
  }
  apply() {
    if (!this.config || !this.entity) return;
    const entity = this.entity;
    const config = this.config;
    const profile = visibilityProfile(entity);
    const routed = routedElement(this.view);
    this.scrollBoundary.update(routed);
    embeddedSpacing(this.view, routed);
    if (routed && !routed.shadowRoot && !customElements.get(routed.localName) && !this.waiting.has(routed)) {
      this.waiting.add(routed);
      const ref = new WeakRef(this);
      void customElements.whenDefined(routed.localName).then(() => ref.deref()?.schedule());
    }
    const scan = profile ? profile.inspect(this.view, config, entity) : inspectNativeRoles(this.view, config, entity);
    const { roots, hide, constrain, trimStacks, available: available2 } = scan;
    const hideMembers = config.show_members === false;
    const router = hideMembers || this.discovered ? nativeRouter(this.view) : void 0;
    const hasMembers = this.members.update(router, hideMembers);
    if (this.discovered) {
      const options = available2 ?? new Set(profile?.options(entity, this.view.entry));
      if (hasMembers) options.add("show_members");
      this.discovered(options);
    }
    this.watch(roots);
    this.reconcile(this.hidden, hide, "display", "none");
    this.reconcile(this.constrained, constrain ?? /* @__PURE__ */ new Set(), "max-width", "100%");
    const trim = scan.trimMargins ?? /* @__PURE__ */ new Set();
    if (hideMembers && hasMembers || config.show_history === false || config.show_logbook === false) {
      const row = trailingSummaryRow(router ?? nativeRouter(this.view), entity, hide, hideMembers && hasMembers);
      if (row) trim.add(row);
    }
    for (const stack of trimStacks ?? []) {
      const children = Array.from(stack.children);
      let lastVisible = children.length - 1;
      while (lastVisible >= 0 && hide.has(children[lastVisible])) lastVisible--;
      if (lastVisible >= 0 && lastVisible < children.length - 1) trim.add(children[lastVisible]);
    }
    this.reconcile(this.trimmed, trim, "margin-bottom", "0");
    const graphic = !config.show_name && (config.details ?? "hidden") === "hidden" ? scan.singleGraphic : void 0;
    if (graphic !== this.graphic) {
      this.graphic = graphic;
      this.onGraphic?.(graphic);
    }
  }
};

// src/entity-registry.ts
var pending = /* @__PURE__ */ new WeakMap();
function registryEntry(hass, entityId) {
  if (!hass.callWS) return Promise.resolve(void 0);
  const scope = hass.connection ?? hass;
  let requests = pending.get(scope);
  if (!requests) pending.set(scope, requests = /* @__PURE__ */ new Map());
  const existing = requests.get(entityId);
  if (existing) return existing;
  const call = Promise.resolve().then(() => hass.callWS({
    type: "config/entity_registry/get",
    entity_id: entityId
  }));
  const request = bounded(call, 5e3).catch(
    (error) => typeof error === "object" && error !== null && "code" in error && error.code === "not_found" ? null : void 0
  ).finally(() => requests.delete(entityId));
  requests.set(entityId, request);
  return request;
}

// src/native-card-editor.ts
var optionLabels = {
  show_navigation: "show_navigation",
  show_name: "show_name",
  show_state: "show_state",
  show_control: "show_control",
  show_buttons: "show_buttons",
  show_favorites: "show_favorites",
  show_secondary_controls: "show_secondary_controls",
  show_members: "show_members",
  show_history: "show_history",
  show_logbook: "show_logbook"
};
var NativeCardEditor = class extends HTMLElement {
  config;
  currentHass;
  selectionForm;
  form;
  zoomField;
  locationField;
  locationKey = "";
  locationEpoch = 0;
  displayedZoom;
  available = [];
  selectionKey = "";
  schemaKey = "";
  dataKey = "";
  registry;
  lookupKey;
  connection;
  lookupReady = false;
  epoch = 0;
  set hass(value) {
    this.currentHass = value;
    this.sync();
  }
  setConfig(config) {
    this.config = { ...config };
    this.sync();
  }
  unwatch;
  connectedCallback() {
    this.unwatch = watchVisibility(this, () => this.sync());
    this.sync();
  }
  disconnectedCallback() {
    this.unwatch?.();
    this.epoch++;
    this.locationEpoch++;
    this.lookupKey = void 0;
  }
  sync() {
    if (!this.isConnected || !this.config || !this.currentHass) return;
    const hass = this.currentHass, config = this.config;
    if (!this.form || !this.selectionForm) {
      this.style.display = "grid";
      this.style.gridTemplateColumns = "minmax(0, 1fr)";
      this.style.rowGap = "var(--ha-space-6)";
      this.selectionForm = this.ownerDocument.createElement("ha-form");
      this.selectionForm.className = "card-selection";
      this.selectionForm.addEventListener("value-changed", this.selectionChanged);
      this.form = this.ownerDocument.createElement("ha-form");
      this.form.className = "card-options";
      this.form.addEventListener("value-changed", this.changed);
      this.append(this.selectionForm, this.form);
    }
    const info = (config.view ?? "info") === "info";
    this.syncSelection(this.selectionForm, config, hass);
    this.syncLocation(config, hass);
    this.syncZoomField(!!config.entity, config, hass);
    const ready = info && !!hass.states[config.entity] && hass.connected !== false && hass.connection?.connected !== false;
    if (this.lookupKey !== config.entity || this.connection !== hass.connection || this.lookupReady !== ready) {
      this.lookupReady = ready;
      this.lookupKey = config.entity;
      this.connection = hass.connection;
      this.registry = void 0;
      const epoch = ++this.epoch;
      if (ready)
        void registryEntry(hass, config.entity).then((value) => {
          if (epoch === this.epoch && this.isConnected) {
            this.registry = value;
            this.sync();
          }
        });
    }
    const entity = hass.states[config.entity];
    this.available = info ? readVisibility(this, config.entity) ?? discoverOptions(entity, this.registry) : config.view === "media_browser" ? ["show_name", "show_navigation"] : ["show_name"];
    const showName = optionEnabled(config, "show_name");
    const names = (config.entity ? this.available : []).flatMap((key) => key === "show_name" && showName ? [key, "name"] : [key]);
    const labels = Object.fromEntries(names.map((name) => [name, localize(hass, name === "name" ? "name" : config.entity.startsWith("cover.") && name === "show_control" ? "show_cover_control" : config.entity.startsWith("cover.") && name === "show_favorites" ? "show_cover_favorites" : optionLabels[name])]));
    labels.details = localize(hass, "details");
    const options = DETAILS_MODES.map((value) => ({ value, label: localize(hass, value) }));
    const placeholder = showName ? entityName(hass, config.entity) : void 0;
    const schemaKey = JSON.stringify([languageOf(hass), names, labels, placeholder, options, info]);
    this.form.hass = hass;
    if (this.schemaKey !== schemaKey) {
      this.schemaKey = schemaKey;
      this.form.computeLabel = (field) => labels[field.name];
      const hint = localize(hass, "navigation_hint");
      this.form.computeHelper = (field) => field.name === "show_navigation" ? hint : "";
      const schema = names.map((name) => name === "name" ? { name, default: placeholder, selector: { text: {} } } : { name, selector: { boolean: {} } });
      if (config.entity && info) schema.push({ name: "details", required: true, selector: { select: { mode: "dropdown", options } } });
      this.form.hidden = !schema.length;
      this.form.schema = schema;
    }
    const data = { ...info ? { details: config.details ?? "hidden" } : {}, ...Object.fromEntries(this.available.map((key) => [key, optionEnabled(config, key)])), ...showName ? { name: config.name ?? "" } : {} };
    const dataKey = JSON.stringify(data);
    if (dataKey !== this.dataKey) {
      this.dataKey = dataKey;
      this.form.data = data;
    }
  }
  syncSelection(form, config, hass) {
    const choices = viewNames.filter((view2) => view2 === config.view || supportsView(view2, hass, config.entity)).map((value) => ({ value, label: localize(hass, value) }));
    const labels = { entity: localize(hass, "entity"), view: localize(hass, "view") };
    const key = JSON.stringify([!!config.entity, choices, labels]);
    form.hass = hass;
    if (this.selectionKey !== key) {
      this.selectionKey = key;
      const schema = [{ name: "entity", required: true, selector: { entity: {} } }];
      if (config.entity) schema.push({ name: "view", required: true, selector: { select: { mode: "dropdown", options: choices } } });
      form.computeLabel = (field) => field.name === "entity" ? labels.entity : labels.view;
      form.schema = schema;
    }
    const view = config.view ?? "info";
    if (form.data?.entity !== config.entity || form.data?.view !== view) form.data = { entity: config.entity, view };
  }
  syncLocation(config, hass) {
    const visible = config.view === "media_browser";
    const enabled = visible && supportsView("media_browser", hass, config.entity) && hass.connected !== false && hass.connection?.connected !== false;
    const location = mediaLocation(config.start_location);
    const key = JSON.stringify([visible, enabled, config.entity, location, languageOf(hass), hass.user?.id]);
    if (key === this.locationKey && this.connection === hass.connection) return;
    this.locationKey = key;
    this.locationEpoch++;
    if (!visible) {
      this.locationField?.remove();
      this.locationField = void 0;
      return;
    }
    if (!this.locationField) {
      const field2 = this.locationField = this.ownerDocument.createElement("ha-picker-field");
      field2.setAttribute("icon", "mdi:folder-outline");
      field2.addEventListener("click", () => {
        if (field2 === this.locationField && !field2.hasAttribute("disabled")) void this.chooseLocation();
      });
      field2.addEventListener("clear", (event) => {
        event.stopPropagation();
        if (field2 === this.locationField && this.config?.start_location) this.saveLocation();
      });
      this.selectionForm.after(field2);
    }
    const field = this.locationField;
    field.setAttribute("label", localize(hass, "start_location"));
    field.setAttribute("value", location ? location.title || location.media_content_id || location.media_content_type : localize(hass, "media_library"));
    field.toggleAttribute("hide-clear-icon", !location);
    field.toggleAttribute("disabled", !enabled);
  }
  saveLocation(location) {
    if (!this.config) return;
    const updated = { ...this.config };
    if (location) updated.start_location = location;
    else delete updated.start_location;
    this.applyConfig(updated);
  }
  async chooseLocation() {
    const epoch = ++this.locationEpoch;
    const current = () => this.isConnected && this.locationEpoch === epoch;
    const fail = () => this.dispatchEvent(new CustomEvent("hass-notification", {
      bubbles: true,
      composed: true,
      detail: { message: localize(this.currentHass, "location_error") }
    }));
    try {
      const dialog = await locationDialog(this.ownerDocument, this.currentHass, this.config.entity, (detail) => {
        if (!current()) return;
        this.locationEpoch++;
        const { item, navigateIds } = detail ?? {};
        if (!item?.can_expand || !Array.isArray(navigateIds) || !navigateIds.length) {
          fail();
          return;
        }
        if (item.can_play && !Array.isArray(item.children)) {
          const child2 = mediaLocation(item);
          if (child2) this.saveLocation(child2);
          else fail();
          return;
        }
        if (navigateIds.length === 1) {
          this.saveLocation();
          return;
        }
        const location = mediaLocation(navigateIds.at(-1));
        if (!location) {
          fail();
          return;
        }
        this.saveLocation(mediaLocation({ ...location, title: item.title ?? location.title }));
      });
      if (current()) this.dispatchEvent(dialog);
    } catch {
      if (current()) fail();
    }
  }
  syncZoomField(visible, config, hass) {
    if (!this.zoomField && visible) {
      const field2 = this.zoomField = this.ownerDocument.createElement("ha-input");
      field2.setAttribute("type", "number");
      field2.setAttribute("inputmode", "numeric");
      field2.setAttribute("min", "1");
      field2.setAttribute("step", "1");
      field2.setAttribute("input-suffix", "%");
      field2.setAttribute("auto-validate", "");
      field2.addEventListener("focusout", this.commitZoom);
      field2.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" || event.isComposing) return;
        event.preventDefault();
        event.stopPropagation();
        this.commitZoom();
      });
      this.form.before(field2);
    }
    const field = this.zoomField;
    if (!field) return;
    field.style.display = visible ? "block" : "none";
    if (!visible) {
      this.displayedZoom = void 0;
      return;
    }
    const label = localize(hass, "zoom");
    if (field.getAttribute("label") !== label) field.setAttribute("label", label);
    const zoom = isZoom(config.zoom) ? config.zoom : DEFAULT_ZOOM;
    if (this.displayedZoom !== zoom) {
      this.displayedZoom = zoom;
      field.value = String(zoom);
    }
  }
  commitZoom = () => {
    const field = this.zoomField, config = this.config;
    if (!field || !config?.entity) return;
    const input = field.value?.trim();
    const zoom = input ? Number(input) : DEFAULT_ZOOM;
    if (!isZoom(zoom)) return;
    if (zoom !== (config.zoom ?? DEFAULT_ZOOM)) {
      const updated = { ...config };
      if (zoom === DEFAULT_ZOOM) delete updated.zoom;
      else updated.zoom = zoom;
      this.applyConfig(updated);
    }
    field.value = String(zoom);
  };
  selectionChanged = (event) => {
    event.stopPropagation();
    const value = event.detail?.value;
    if (!value || !this.config || !isEntityId(value.entity)) return;
    const updated = { ...this.config, entity: value.entity };
    if (value.entity !== this.config.entity) {
      delete updated.start_location;
      if (updated.view && this.currentHass && !supportsView(updated.view, this.currentHass, value.entity)) delete updated.view;
    } else if (isView(value.view) && value.view !== (this.config.view ?? "info")) {
      if (value.view === "info") delete updated.view;
      else if (this.currentHass && supportsView(value.view, this.currentHass, value.entity)) updated.view = value.view;
    }
    this.applyConfig(updated);
  };
  changed = (event) => {
    event.stopPropagation();
    const value = event.detail?.value;
    if (!value || !this.config?.entity) return;
    const updated = { ...this.config };
    if ((this.config.view ?? "info") === "info" && isDetailsMode(value.details)) {
      if (value.details === "hidden") delete updated.details;
      else updated.details = value.details;
    }
    if (optionEnabled(this.config, "show_name")) {
      if (typeof value.name === "string" && value.name.trim()) updated.name = value.name;
      else if (value.name == null || typeof value.name === "string") delete updated.name;
    }
    for (const key of this.available) if (typeof value[key] === "boolean" && value[key] !== optionEnabled(this.config, key)) {
      const defaultValue = key !== "show_name";
      if (value[key] === defaultValue) delete updated[key];
      else updated[key] = value[key];
    }
    this.applyConfig(updated);
  };
  applyConfig(updated) {
    if (JSON.stringify(updated) === JSON.stringify(this.config)) return;
    this.config = updated;
    this.sync();
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: updated }, bubbles: true, composed: true }));
  }
};
if (!customElements.get("native-more-info-card-editor")) customElements.define("native-more-info-card-editor", NativeCardEditor);

// src/native-info-adapter.ts
function createNativeInfo(document2, entityId, hass) {
  const view = document2.createElement(INFO_TAG);
  view.entityId = entityId;
  view.hass = hass;
  view.editMode = false;
  return view;
}
function updateNativeInfo(view, hass) {
  if (view.hass !== hass) view.hass = hass;
}

// src/native-child-navigation.ts
function appRoot(source) {
  let node = source;
  while (true) {
    const root = node.getRootNode();
    if (!(root instanceof ShadowRoot)) return void 0;
    if (root.host.localName === "home-assistant") return root;
    node = root.host;
  }
}
function childDetail(event) {
  const detail = event.detail;
  return detail && typeof detail.viewTag === "string" && detail.viewTag.includes("-") ? detail : void 0;
}
function displayedChild(adaptive, detail) {
  const wrapper = adaptive.querySelector(".child-view");
  const child2 = wrapper?.firstElementChild;
  return child2?.localName === detail.viewTag && child2.params === detail.viewParams ? child2 : void 0;
}
function trackCardDialog(root, dialog, adaptive, initial, signal, current) {
  if (typeof dialog.closeDialog !== "function" || signal.aborted) return;
  const stack = [initial];
  const lifetime = new AbortController();
  const options = { capture: true, signal: lifetime.signal };
  const dispose = () => {
    lifetime.abort();
    signal.removeEventListener("abort", dispose);
  };
  const stillOwned = () => !signal.aborted && current() && dialog.isConnected && adaptive.open === true && dialog.shadowRoot?.querySelector("ha-adaptive-dialog") === adaptive;
  root.addEventListener("hass-more-info", dispose, options);
  dialog.addEventListener("dialog-closed", dispose, options);
  signal.addEventListener("abort", dispose, { once: true });
  dialog.addEventListener("show-child-view", (event) => {
    if (!event.composedPath().includes(adaptive)) return;
    if (!stillOwned() || !displayedChild(adaptive, stack[stack.length - 1])) {
      dispose();
      return;
    }
    const detail = childDetail(event);
    if (!detail) {
      dispose();
      return;
    }
    stack.push(detail);
  }, options);
  const back = (event) => {
    if (!stillOwned()) {
      dispose();
      return;
    }
    const active = displayedChild(adaptive, stack[stack.length - 1]);
    if (!active) {
      dispose();
      return;
    }
    if (stack.length > 1) {
      stack.pop();
      return;
    }
    if (adaptive.preventScrimClose !== false || typeof dialog.closeDialog !== "function") {
      dispose();
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    dispose();
    dialog.closeDialog();
  };
  dialog.addEventListener("click", (event) => {
    const headerBack = adaptive.querySelector('ha-icon-button-prev[slot="headerNavigationIcon"]');
    if (headerBack && event.composedPath().includes(headerBack)) back(event);
  }, options);
  dialog.addEventListener("close-child-view", (event) => {
    if (event.composedPath().includes(adaptive)) back(event);
  }, options);
}
function openNativeChild(source, entityId, event, signal, open, current) {
  const detail = childDetail(event);
  const root = appRoot(source);
  if (!root || !detail) {
    open();
    return;
  }
  let frame = 0;
  let timeout;
  const cancel = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    signal.removeEventListener("abort", cancel);
    root.removeEventListener("hass-more-info", cancel, true);
    root.removeEventListener("dialog-closed", closed, true);
  };
  const closed = (e) => {
    if (e.detail?.dialog === "ha-more-info-dialog") cancel();
  };
  if (signal.aborted || !current()) return;
  open();
  root.addEventListener("hass-more-info", cancel, true);
  root.addEventListener("dialog-closed", closed, true);
  signal.addEventListener("abort", cancel, { once: true });
  timeout = setTimeout(cancel, 5e3);
  const forward = () => {
    if (!current() || signal.aborted) {
      cancel();
      return;
    }
    const dialog = root.querySelector("ha-more-info-dialog");
    const adaptive = dialog?.shadowRoot?.querySelector("ha-adaptive-dialog");
    const info = adaptive?.querySelector("ha-more-info-info");
    if (dialog && adaptive?.open === true && info?.entityId === entityId && info.isConnected) {
      cancel();
      info.dispatchEvent(new CustomEvent("show-child-view", {
        detail,
        bubbles: true,
        composed: true
      }));
      trackCardDialog(root, dialog, adaptive, detail, signal, current);
      return;
    }
    frame = requestAnimationFrame(forward);
  };
  frame = requestAnimationFrame(forward);
}

// src/native-more-info-card.ts
var TAG = "native-more-info-card";
var loader = new NativeInfoLoader(customElements);
var NativeMoreInfoCard = class extends HTMLElement {
  config;
  inputConfig;
  currentHass;
  shell;
  heading;
  status;
  entityWarning;
  body;
  native;
  alternate;
  updateViewOptions;
  resumeMediaPath;
  viewer;
  stopWatchingOptions;
  camera;
  cameraFailed = false;
  visibility;
  details;
  resizeObserver;
  measurementFrame;
  childNavigation;
  minRows;
  graphic;
  minColumns;
  sectionChildren;
  currentLayout;
  get layout() {
    return this.currentLayout;
  }
  set layout(value) {
    if (value === this.currentLayout) return;
    this.currentLayout = value;
    this.stopObservingSize();
    if (this.isConnected && this.shell) this.observeSize();
  }
  get fixedRows() {
    return this.layout === "grid" && this.config ? requestedRows(this.config) : void 0;
  }
  static getConfigElement() {
    return document.createElement("native-more-info-card-editor");
  }
  static getStubConfig(hass, entities, entitiesFallback) {
    return { entity: defaultEntity(hass, entities, entitiesFallback) };
  }
  generation = 0;
  registryGeneration = 0;
  loading = false;
  failed = false;
  previewRequested = false;
  inPicker = false;
  get isPreview() {
    return this.previewRequested || this.inPicker;
  }
  connection;
  wasOffline = false;
  statusKey;
  statusTextKey;
  get contentScale() {
    return (this.config?.zoom ?? DEFAULT_ZOOM) / DEFAULT_ZOOM;
  }
  get layoutMinimumColumns() {
    return scaledMinimumColumns(minimumColumns(this.config, !!this.graphic), this.contentScale);
  }
  setConfig(input) {
    const config = validateConfig(input, true);
    if (this.config?.entity !== config.entity || (this.config?.view ?? "info") !== (config.view ?? "info") || config.view === "media_browser" && !sameLocation(this.config?.start_location, config.start_location)) {
      this.reset();
      this.minRows = void 0;
      this.minColumns = void 0;
    }
    if (this.inputConfig !== input) {
      releasePreviewSize(this, this.inputConfig);
      this.stopObservingSize();
    }
    const previousScale = this.contentScale;
    this.inputConfig = input;
    this.config = config;
    this.updateViewOptions?.(config);
    this.render();
    if (previousScale !== this.contentScale) this.measureSize();
  }
  set hass(hass) {
    const themeChanged = this.currentHass?.themes !== hass.themes || this.currentHass?.selectedTheme !== hass.selectedTheme;
    this.currentHass = hass;
    this.render();
    if (themeChanged && this.isConnected && (this.native || this.alternate) && this.measurementFrame === void 0) {
      this.measurementFrame = requestAnimationFrame(() => {
        this.measurementFrame = void 0;
        this.measureSize();
      });
    }
  }
  get hass() {
    return this.currentHass;
  }
  set preview(value) {
    const next = Boolean(value);
    if (this.previewRequested === next) return;
    this.previewRequested = next;
    this.reset();
    this.render();
  }
  get preview() {
    return this.isPreview;
  }
  connectedCallback() {
    this.inPicker = !!cardHost(this, "hui-card-picker");
    this.render();
  }
  disconnectedCallback() {
    this.inPicker = false;
    this.stopObservingSize();
    if (this.measurementFrame !== void 0) cancelAnimationFrame(this.measurementFrame);
    this.measurementFrame = void 0;
    this.reset();
  }
  getGridOptions() {
    const preview = readPreviewSize(this);
    if (preview) return previewGridOptions(preview.minRows, preview.minColumns);
    return gridOptions(this.minRows, this.layoutMinimumColumns);
  }
  getCardSize() {
    const preview = readPreviewSize(this);
    if (preview) return previewCardSize(preview.rows);
    const shell = this.shell;
    if (!shell || !this.native && !this.alternate && !this.camera) return cardSize();
    return cardSize(this.contentScale === 1 ? shell.offsetHeight : shell.getBoundingClientRect().height);
  }
  stopObservingSize() {
    this.sectionChildren?.disconnect();
    this.sectionChildren = void 0;
    this.resizeObserver?.disconnect();
    this.resizeObserver = void 0;
  }
  observeSize() {
    const shell = this.shell;
    if (this.resizeObserver || !shell) return;
    const fixed = this.fixedRows !== void 0;
    this.style.height = fixed ? "100%" : "";
    shell.style.minHeight = fixed ? "100%" : "";
    shell.style.alignContent = fixed && this.graphic ? "center" : "";
    const observer = this.resizeObserver = new ResizeObserver(() => this.measureSize());
    observer.observe(shell);
    if (!fixed) return;
    for (const child2 of Array.from(shell.children)) observer.observe(child2, { box: "border-box" });
    this.sectionChildren = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of Array.from(record.removedNodes)) if (node instanceof Element) observer.unobserve(node);
        for (const node of Array.from(record.addedNodes)) if (node instanceof Element) observer.observe(node, { box: "border-box" });
      }
      this.measureSize();
    });
    this.sectionChildren.observe(shell, { childList: true });
  }
  measureSize() {
    if (!this.native && !this.alternate && !this.camera || !this.isConnected || !this.shell || !this.status?.hidden) return;
    if (this.heading?.isConnected) {
      const padding = suppliesTitleSpacing(this.body.firstElementChild) ? "0px" : "";
      if (this.heading.style.paddingBlockEnd !== padding) this.heading.style.paddingBlockEnd = padding;
    }
    const requested = this.fixedRows;
    const height = requested === void 0 ? this.shell.getBoundingClientRect().height : intrinsicHeight(this.shell, this.contentScale);
    if (height <= 0) return;
    const metrics = gridMetrics(this);
    const rows = contentRows(height, metrics.row, metrics.gap);
    const minColumns = this.layoutMinimumColumns;
    let minRows = rows;
    const surface = this.graphic ?? (this.config?.view === "media_browser" ? this.alternate : void 0);
    const surfaceHeight = surface?.getBoundingClientRect().height;
    if (surface && surfaceHeight) {
      const fit = this.graphic ? fitGraphic(height, surfaceHeight, requested, metrics) : fitSurface(height, surfaceHeight, views.media_browser.viewportRows, requested, metrics, this.contentScale);
      minRows = fit.minRows;
      let target = fit.target;
      if (target !== void 0 && this.contentScale !== 1) target = Math.floor(target / this.contentScale);
      if (this.graphic) {
        const cap = target === void 0 ? "100%" : `min(100%, ${target}px)`;
        if (surface.style.maxWidth !== cap) surface.style.setProperty("max-width", cap, "important");
      } else {
        const viewport = target === void 0 ? MEDIA_VIEWPORT : `${target}px`;
        if (surface.style.height !== viewport) surface.style.height = viewport;
      }
    }
    publishPreviewSize(this, this.inputConfig, { rows, minRows, minColumns });
    const widthChanged = minColumns !== (this.minColumns ?? minimumColumns(this.config));
    if (minRows === this.minRows && !widthChanged) return;
    this.minRows = minRows;
    this.minColumns = minColumns;
    if (this.layout === "grid" && (requested !== void 0 || widthChanged)) {
      this.dispatchEvent(new CustomEvent("card-updated", { bubbles: true, composed: true }));
    }
  }
  clearDetails() {
    this.details?.disconnect();
    this.details = void 0;
  }
  syncDetails(hass) {
    const { entity, details = "hidden" } = this.config;
    if (this.details?.mode !== details) this.clearDetails();
    if (details === "hidden") return;
    if (this.details) this.details.update(hass);
    else {
      const passive = this.isPreview && (this.inPicker || !cardHost(this, "hui-dialog-edit-card"));
      this.details = new NativeDetails(this.shell, hass, entity, details, passive);
    }
  }
  clearCamera() {
    this.camera?.disconnect();
    this.camera = void 0;
    this.cameraFailed = false;
  }
  reset() {
    this.stopWatchingOptions?.();
    this.stopWatchingOptions = void 0;
    this.clearCamera();
    this.clearDetails();
    this.childNavigation?.abort();
    this.childNavigation = void 0;
    clearVisibility(this);
    releasePreviewSize(this, this.inputConfig);
    this.generation++;
    this.registryGeneration++;
    this.loading = false;
    this.failed = false;
    this.wasOffline = false;
    this.connection = void 0;
    this.visibility?.disconnect();
    this.visibility = void 0;
    this.graphic = void 0;
    if (this.shell) this.shell.style.alignContent = "";
    this.body?.replaceChildren();
    this.native = void 0;
    this.alternate = void 0;
    this.updateViewOptions = void 0;
    this.resumeMediaPath = void 0;
    this.viewer = void 0;
    if (this.body) this.body.inert = false;
    this.heading?.style.removeProperty("padding-block-end");
    this.clearStatus();
  }
  ensureShell() {
    if (this.shell) return;
    this.style.display = "block";
    this.shell = this.ownerDocument.createElement("ha-card");
    this.shell.style.overflow = "clip";
    this.heading = this.ownerDocument.createElement("h1");
    this.heading.className = "card-header";
    this.heading.style.overflowWrap = "anywhere";
    this.status = this.ownerDocument.createElement("div");
    this.status.className = "card-content";
    this.status.hidden = true;
    this.body = this.ownerDocument.createElement("div");
    this.shell.append(this.status, this.body);
    for (const event of ["hass-action", "cover-command", "cover-drag-changed", "toggle-edit-mode", "click", "pointerdown", "keydown", "change", "input", "show-dialog", "hass-more-info"]) {
      this.body.addEventListener(event, (e) => {
        if (this.isPreview || this.wasOffline || this.offline()) {
          e.stopImmediatePropagation();
          e.preventDefault();
        }
      }, true);
    }
    this.body.addEventListener("show-child-view", (event) => {
      event.stopPropagation();
      if (this.isPreview || this.offline() || !this.native && !this.alternate || !this.config) return;
      this.childNavigation?.abort();
      const controller = this.childNavigation = new AbortController();
      const id = this.config.entity;
      openNativeChild(
        this,
        id,
        event,
        controller.signal,
        () => this.openMoreInfo(),
        () => this.isConnected && !this.isPreview && !this.offline() && this.config?.entity === id
      );
    });
    this.append(this.shell);
  }
  // Mirror Lovelace createEntityNotFoundWarning. Only NOT_RUNNING
  // selects the startup message, even when Core later reports STARTING.
  showEntityWarning(hass) {
    const key = hass.config?.state === "NOT_RUNNING" ? "starting" : "missing";
    if (!customElements.get("hui-warning")) {
      this.showStatus(key);
      return;
    }
    if (!this.entityWarning) {
      this.clearStatus();
      this.entityWarning = this.ownerDocument.createElement("hui-warning");
      this.shell.replaceWith(this.entityWarning);
    }
    const message = localize(hass, key);
    if (this.entityWarning.textContent !== message) this.entityWarning.textContent = message;
  }
  clearStatus() {
    if (this.entityWarning) {
      this.entityWarning.replaceWith(this.shell);
      this.entityWarning = void 0;
    }
    this.statusKey = void 0;
    if (this.status) {
      this.status.hidden = true;
      this.status.replaceChildren();
    }
  }
  showStatus(key) {
    const status = this.status;
    const message = localize(this.currentHass, key);
    const retryLabel = key === "incompatible" ? localize(this.currentHass, "retry") : "";
    const openLabel = key === "incompatible" ? localize(this.currentHass, "open") : "";
    const textKey = JSON.stringify([message, retryLabel, openLabel]);
    if (this.statusKey === key && this.statusTextKey === textKey) return;
    this.statusKey = key;
    this.statusTextKey = textKey;
    status.hidden = false;
    status.replaceChildren();
    const alert = this.ownerDocument.createElement("ha-alert");
    alert.setAttribute("alert-type", key === "loading" || key === "select_entity" || key === "no_still" ? "info" : "warning");
    alert.textContent = message;
    status.append(alert);
    if (key === "incompatible") {
      const retry = this.ownerDocument.createElement("ha-button");
      retry.textContent = retryLabel;
      retry.addEventListener("click", () => {
        this.failed = false;
        this.render();
      });
      const more = this.ownerDocument.createElement("ha-button");
      more.textContent = openLabel;
      more.addEventListener("click", () => this.openMoreInfo());
      status.append(retry, more);
    }
  }
  openMoreInfo() {
    if (!this.isConnected || this.isPreview || !this.config || this.offline()) return;
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      detail: { entityId: this.config.entity },
      bubbles: true,
      composed: true
    }));
  }
  offline() {
    return this.currentHass?.connected === false || this.currentHass?.connection?.connected === false;
  }
  render() {
    if (!this.isConnected || !this.config || !this.currentHass) return;
    this.ensureShell();
    const zoom = this.contentScale === 1 ? "" : String(this.contentScale);
    if (this.shell.style.zoom !== zoom) this.shell.style.zoom = zoom;
    this.observeSize();
    const hass = this.currentHass;
    const id = this.config.entity;
    const entity = hass.states?.[id];
    const offline = this.offline();
    this.shell.inert = offline;
    const title = cardName(this.config, hass);
    const heading = this.heading;
    if (title) {
      if (heading.textContent !== title) heading.textContent = title;
      if (!heading.parentElement) this.shell.prepend(heading);
    } else heading.remove();
    if (!id) {
      this.showStatus("select_entity");
      return;
    }
    const view = this.config.view ?? "info";
    const fromState = view === "details" || view === "info" && !id.startsWith("camera.");
    const reconnected = !offline && this.wasOffline;
    if (offline) {
      if (this.loading && (!fromState || !entity)) this.reset();
      this.clearCamera();
      if (!this.wasOffline) {
        this.childNavigation?.abort();
        this.registryGeneration++;
        releasePreviewSize(this, this.inputConfig);
      }
      this.clearStatus();
    }
    this.wasOffline = offline;
    this.body.inert = offline || view !== "info" && this.isPreview;
    if (offline && (!fromState || !entity || this.failed)) return;
    if (reconnected) {
      this.failed = false;
      this.stopObservingSize();
      this.observeSize();
    }
    if (!entity) {
      if (this.native || this.alternate || this.camera || this.loading || this.failed) this.reset();
      this.showEntityWarning(hass);
      return;
    }
    if (this.entityWarning) this.clearStatus();
    if (view !== "info") {
      const viewer = JSON.stringify([hass.user?.id, hass.user?.is_admin, hass.auth?.external?.config?.hasEntityAddTo]);
      if ((this.alternate || this.loading || this.failed) && (!fromState && reconnected || this.viewer !== viewer || this.connection !== hass.connection)) {
        this.reset();
        this.wasOffline = offline;
        this.body.inert = offline || this.isPreview;
      }
      if (!supportsView(view, hass, id)) {
        if (this.alternate || this.loading || this.failed) this.reset();
        this.showStatus("unavailable_view");
        return;
      }
      this.viewer = viewer;
      this.connection = hass.connection;
      if (this.alternate) {
        if ("hass" in this.alternate && this.alternate.hass !== hass) this.alternate.hass = hass;
        this.clearStatus();
        return;
      }
    }
    if (view === "info" && this.isPreview && id.startsWith("camera.")) {
      this.body.inert = true;
      if (entity.state === "unavailable" || entity.state === "unknown") {
        this.clearCamera();
        this.showStatus("no_still");
      } else {
        if (!this.camera) {
          this.camera = new CameraPreview(this.body, hass, id, () => {
            this.cameraFailed = true;
            this.showStatus("no_still");
          });
        }
        if (this.cameraFailed) this.showStatus("no_still");
        else this.clearStatus();
      }
      this.syncDetails(hass);
      return;
    }
    if (this.native) {
      updateNativeInfo(this.native, hass);
      this.syncDetails(hass);
      this.visibility?.update(this.config, entity);
      if (!offline && (reconnected || this.connection !== hass.connection)) this.fetchEntry(this.native, id);
      this.clearStatus();
      return;
    }
    if (this.failed) {
      this.showStatus("incompatible");
      return;
    }
    if (!offline) this.showStatus("loading");
    if (this.loading) return;
    this.loading = true;
    const generation = this.generation;
    void loader.load().then(async () => {
      if (generation !== this.generation || !this.isConnected) return;
      if (this.offline() !== this.wasOffline) {
        this.render();
        if (generation !== this.generation) return;
      }
      if (view !== "info") {
        const current = () => generation === this.generation && this.isConnected && (fromState || !this.offline());
        const pick = await loadView(this.ownerDocument, view, this.currentHass, id);
        if (!current()) return;
        const spec = views[view];
        const entry = "entry" in spec ? await registryEntry(this.currentHass, id) : void 0;
        if (!current()) return;
        if (view === "voice_assistants" && !entry) throw new Error("Missing registry entry");
        const body = this.body;
        const { element, updateOptions } = createAlternate(
          body,
          view,
          id,
          this.currentHass,
          pick,
          () => current() && !this.isPreview && this.alternate === element ? this.currentHass : void 0,
          this.resumeMediaPath,
          (path) => {
            if (!current() || this.alternate !== element || this.isPreview) return;
            this.reset();
            this.resumeMediaPath = path;
            this.render();
          },
          this.config?.start_location
        );
        this.resumeMediaPath = void 0;
        if ("entry" in spec) element.entry = entry;
        this.alternate = element;
        this.updateViewOptions = updateOptions;
        updateOptions?.(this.config);
        body.inert = this.offline() || this.isPreview;
        element.inert = this.isPreview;
        body.append(element);
        await element.updateComplete;
        if (!current()) return;
        embeddedSpacing(element);
        if (view === "history" && element.shadowRoot && !element.shadowRoot.querySelector("ha-more-info-history,ha-more-info-logbook")) {
          throw new Error("No history or activity for this entity");
        }
        if ("refreshOnOptions" in spec) {
          this.stopWatchingOptions = watchOptions(this.currentHass, id, () => {
            if (!current() || this.alternate !== element) return;
            this.reset();
            this.render();
          });
        }
        this.loading = false;
        this.clearStatus();
        this.measureSize();
        return;
      }
      this.loading = false;
      if (!this.currentHass?.states?.[id] || this.offline() && !fromState) {
        this.render();
        return;
      }
      const native = createNativeInfo(this.ownerDocument, id, this.currentHass);
      if (!("entityId" in Object.getPrototypeOf(native))) throw new Error("Native view not upgraded");
      this.native = native;
      native.inert = this.isPreview;
      this.body.append(native);
      this.stopObservingSize();
      this.observeSize();
      this.visibility = new NativeVisibility(native, this.isPreview ? (roles2) => {
        if (this.isPreview && this.config?.entity === id) publishVisibility(this, id, roles2);
      } : void 0, (graphic) => {
        if (this.graphic && this.graphic !== graphic && this.graphic.isConnected && this.graphic.style.maxWidth.startsWith("min(")) {
          this.graphic.style.setProperty("max-width", "100%", "important");
        }
        if (graphic) native.style.setProperty("--ha-space-6", "var(--ha-space-4)");
        else native.style.removeProperty("--ha-space-6");
        this.graphic = graphic;
        this.shell.style.alignContent = graphic && this.fixedRows !== void 0 ? "center" : "";
        if (this.visibility && this.isConnected) this.measureSize();
      });
      this.visibility.update(this.config, this.currentHass.states[id]);
      this.clearStatus();
      if (!this.offline()) this.fetchEntry(native, id);
      this.syncDetails(this.currentHass);
    }).catch(() => {
      if (generation !== this.generation || !this.isConnected) return;
      this.loading = false;
      this.failed = true;
      this.clearDetails();
      this.visibility?.disconnect();
      this.visibility = void 0;
      this.graphic = void 0;
      this.body?.replaceChildren();
      this.native = void 0;
      this.alternate = void 0;
      this.updateViewOptions = void 0;
      this.resumeMediaPath = void 0;
      this.render();
    });
  }
  fetchEntry(native, id) {
    const hass = this.currentHass;
    this.connection = hass.connection;
    const generation = ++this.registryGeneration;
    void registryEntry(hass, id).then((entry) => {
      if (generation === this.registryGeneration && this.native === native && this.isConnected && !this.offline()) {
        native.entry = entry;
        const state = this.currentHass?.states[id];
        if (state && this.config) this.visibility?.update(this.config, state);
      }
    });
  }
};
if (!customElements.get(TAG)) customElements.define(TAG, NativeMoreInfoCard);
var catalog = window;
catalog.customCards ??= [];
if (!catalog.customCards.some((card) => card.type === TAG)) catalog.customCards.push({
  type: TAG,
  name: "Native More Info Card",
  description: "Home Assistant\u2019s native entity controls, directly on your dashboard.",
  preview: true,
  getEntitySuggestion: entitySuggestion
});
