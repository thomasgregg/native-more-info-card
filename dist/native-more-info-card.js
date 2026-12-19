// src/config.ts
function validateConfig(input) {
  if (!input || typeof input !== "object") throw new Error("Specify a cover entity.");
  const config = input;
  if (typeof config.entity !== "string" || !/^cover\.[a-z0-9_]+$/.test(config.entity)) {
    throw new Error("This feasibility build supports cover entities only.");
  }
  if (config.show_name !== void 0 && typeof config.show_name !== "boolean") {
    throw new Error("show_name must be a boolean.");
  }
  return { ...config };
}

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

// src/localize.ts
var translations = {
  en: {
    loading: "Loading native controls\u2026",
    missing: "Entity not available.",
    offline: "Home Assistant is disconnected.",
    incompatible: "Native controls could not be loaded. Open More Info or retry.",
    retry: "Retry",
    open: "Open More Info",
    preview: "Native cover controls are available on the dashboard."
  },
  de: {
    loading: "Native Steuerung wird geladen\u2026",
    missing: "Entit\xE4t nicht verf\xFCgbar.",
    offline: "Verbindung zu Home Assistant unterbrochen.",
    incompatible: "Native Steuerung konnte nicht geladen werden. \xD6ffne Mehr Informationen oder versuche es erneut.",
    retry: "Erneut versuchen",
    open: "Mehr Informationen \xF6ffnen",
    preview: "Die native Rollladensteuerung ist auf dem Dashboard verf\xFCgbar."
  }
};
function localize(hass, key) {
  const language = (hass?.locale?.language ?? hass?.language ?? "en").toLowerCase();
  return translations[language.split("-")[0] === "de" ? "de" : "en"][key];
}

// src/native-info-loader.ts
var INFO_TAG = "ha-more-info-info";
var COVER_TAG = "more-info-cover";
var NativeInfoLoader = class {
  pending;
  registry;
  helpers;
  timeout;
  constructor(registry, helpers, timeout = 8e3) {
    this.registry = registry;
    this.helpers = helpers;
    this.timeout = timeout;
  }
  load() {
    if (this.registry.get(INFO_TAG) && this.registry.get(COVER_TAG)) return Promise.resolve();
    if (this.pending) return this.pending;
    const run = async () => {
      const infoReady = this.registry.whenDefined(INFO_TAG);
      const coverReady = this.registry.get(COVER_TAG) ? Promise.resolve() : (async () => {
        const helpers = await this.helpers();
        await helpers?.importMoreInfoControl?.("cover");
        await this.registry.whenDefined(COVER_TAG);
      })();
      await bounded(Promise.all([infoReady, coverReady]), this.timeout);
    };
    this.pending = run().finally(() => {
      this.pending = void 0;
    });
    return this.pending;
  }
};

// src/native-info-adapter.ts
function createNativeInfo(document, entityId, hass) {
  const view = document.createElement(INFO_TAG);
  view.entityId = entityId;
  view.hass = hass;
  view.editMode = false;
  return view;
}
function updateNativeInfo(view, hass) {
  if (view.hass !== hass) view.hass = hass;
}

// src/native-more-info-card.ts
var TAG = "native-more-info-card";
var loader = new NativeInfoLoader(
  customElements,
  () => window.loadCardHelpers?.() ?? Promise.resolve(void 0)
);
var NativeMoreInfoCard = class extends HTMLElement {
  config;
  currentHass;
  shell;
  status;
  body;
  native;
  generation = 0;
  registryGeneration = 0;
  loading = false;
  failed = false;
  isPreview = false;
  connection;
  wasOffline = false;
  statusKey;
  statusLanguage;
  setConfig(input) {
    const config = validateConfig(input);
    if (this.config?.entity !== config.entity) this.reset();
    this.config = config;
    this.render();
  }
  set hass(hass) {
    this.currentHass = hass;
    this.render();
  }
  get hass() {
    return this.currentHass;
  }
  set preview(value) {
    const next = Boolean(value);
    if (this.isPreview === next) return;
    this.isPreview = next;
    this.reset();
    this.render();
  }
  get preview() {
    return this.isPreview;
  }
  connectedCallback() {
    this.render();
  }
  disconnectedCallback() {
    this.reset();
  }
  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }
  getCardSize() {
    return this.shell?.offsetHeight ? Math.max(1, Math.ceil(this.shell.offsetHeight / 50)) : 8;
  }
  reset() {
    this.generation++;
    this.registryGeneration++;
    this.loading = false;
    this.failed = false;
    this.wasOffline = false;
    this.connection = void 0;
    this.native?.remove();
    this.native = void 0;
    if (this.body) this.body.inert = false;
    this.clearStatus();
  }
  ensureShell() {
    if (this.shell) return;
    this.style.display = "block";
    this.shell = this.ownerDocument.createElement("ha-card");
    this.status = this.ownerDocument.createElement("div");
    this.status.className = "card-content";
    this.status.hidden = true;
    this.body = this.ownerDocument.createElement("div");
    this.shell.append(this.status, this.body);
    this.append(this.shell);
  }
  clearStatus() {
    this.statusKey = void 0;
    if (this.status) {
      this.status.hidden = true;
      this.status.replaceChildren();
    }
  }
  showStatus(key) {
    const status = this.status;
    const language = this.currentHass?.locale?.language ?? this.currentHass?.language;
    if (this.statusKey === key && this.statusLanguage === language) return;
    this.statusKey = key;
    this.statusLanguage = language;
    status.hidden = false;
    status.replaceChildren();
    const alert = this.ownerDocument.createElement("ha-alert");
    alert.setAttribute("alert-type", key === "loading" || key === "preview" ? "info" : "warning");
    alert.textContent = localize(this.currentHass, key);
    status.append(alert);
    if (key === "incompatible") {
      const retry = this.ownerDocument.createElement("ha-button");
      retry.textContent = localize(this.currentHass, "retry");
      retry.addEventListener("click", () => {
        this.failed = false;
        this.render();
      });
      const more = this.ownerDocument.createElement("ha-button");
      more.textContent = localize(this.currentHass, "open");
      more.addEventListener("click", () => {
        if (!this.isConnected || this.isPreview || !this.config || this.offline()) return;
        this.dispatchEvent(new CustomEvent("hass-more-info", {
          detail: { entityId: this.config.entity },
          bubbles: true,
          composed: true
        }));
      });
      status.append(retry, more);
    }
  }
  offline() {
    return this.currentHass?.connected === false || this.currentHass?.connection?.connected === false;
  }
  render() {
    if (!this.isConnected || !this.config || !this.currentHass) return;
    this.ensureShell();
    const hass = this.currentHass;
    const id = this.config.entity;
    const entity = hass.states?.[id];
    const title = this.config.show_name === true ? entity ? hass.formatEntityName?.(entity) ?? (typeof entity.attributes.friendly_name === "string" ? entity.attributes.friendly_name : id) : id : "";
    if (this.shell.header !== title) this.shell.header = title;
    if (this.isPreview) {
      this.showStatus("preview");
      return;
    }
    if (this.offline()) {
      if (!this.wasOffline) {
        this.registryGeneration++;
        this.wasOffline = true;
      }
      this.body.inert = true;
      this.showStatus("offline");
      return;
    }
    const reconnected = this.wasOffline;
    this.wasOffline = false;
    this.body.inert = false;
    if (!entity) {
      if (this.native || this.loading || this.failed) this.reset();
      this.showStatus("missing");
      return;
    }
    if (this.native) {
      updateNativeInfo(this.native, hass);
      if (reconnected || this.connection !== hass.connection) this.fetchEntry(this.native, id);
      this.clearStatus();
      return;
    }
    if (this.loading) {
      this.showStatus("loading");
      return;
    }
    if (this.failed) {
      this.showStatus("incompatible");
      return;
    }
    this.loading = true;
    this.showStatus("loading");
    const generation = this.generation;
    void loader.load().then(() => {
      if (generation !== this.generation || !this.isConnected || this.isPreview) return;
      this.loading = false;
      if (this.offline() || !this.currentHass?.states?.[id]) {
        this.render();
        return;
      }
      const native = createNativeInfo(this.ownerDocument, id, this.currentHass);
      if (!("entityId" in Object.getPrototypeOf(native))) throw new Error("Native view not upgraded");
      this.native = native;
      this.body.append(native);
      this.clearStatus();
      this.fetchEntry(native, id);
    }).catch(() => {
      if (generation !== this.generation || !this.isConnected) return;
      this.loading = false;
      this.failed = true;
      this.native?.remove();
      this.native = void 0;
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
  description: "Experimental native cover controls. YAML configuration only.",
  preview: false
});
