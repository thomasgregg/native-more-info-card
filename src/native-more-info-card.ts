import { embeddedSpacing } from "./embedded-spacing.ts";
import { sameLocation } from "./media-location.ts";
import { watchOptions } from "./registry-updates.ts";
import { supportsView, views } from "./native-views.ts";
import { loadView } from "./native-view-loader.ts";
import { createAlternate, MEDIA_VIEWPORT, type NativeView } from "./native-view-adapter.ts";
import { CameraPreview } from "./camera-preview.ts";
import { defaultEntity, entitySuggestion } from "./entity-suggestion.ts";
import { minimumColumns } from "./native-exceptions.ts";
import { cardSize, gridOptions, gridMetrics, contentRows, fitGraphic, fitSurface, intrinsicHeight, requestedRows, suppliesTitleSpacing, scaledMinimumColumns } from "./card-layout.ts";
import { readPreviewSize, publishPreviewSize, releasePreviewSize, previewGridOptions, previewCardSize } from "./layout-preview-bridge.ts";
import { cardHost, publishVisibility, clearVisibility } from "./visibility-preview-bridge.ts";
import { NativeDetails } from "./native-details.ts";
import { NativeVisibility } from "./native-visibility.ts";
import "./native-card-editor.ts";
import { cardName } from "./card-name.ts";
import { DEFAULT_ZOOM, validateConfig } from "./config.ts";
import { registryEntry } from "./entity-registry.ts";
import { localize, type Message } from "./localize.ts";
import { createNativeInfo, updateNativeInfo } from "./native-info-adapter.ts";
import { openNativeChild } from "./native-child-navigation.ts";
import { NativeInfoLoader } from "./native-info-loader.ts";
import type { CardConfig, Hass, NativeInfo } from "./types.ts";

const TAG = "native-more-info-card";
const loader = new NativeInfoLoader(customElements);

class NativeMoreInfoCard extends HTMLElement {
  private config?: CardConfig;
  private inputConfig?: object;
  private currentHass?: Hass;
  private shell?: HTMLElement;
  private heading?: HTMLElement;
  private status?: HTMLElement;
  private entityWarning?: HTMLElement;
  private body?: HTMLElement;
  private native?: NativeInfo;
  private alternate?: NativeView;
  private updateViewOptions?: (config: CardConfig) => void;
  private resumeMediaPath?: unknown[];
  private viewer?: string;
  private stopWatchingOptions?: () => void;
  private camera?: CameraPreview;
  private cameraFailed = false;
  private visibility?: NativeVisibility;
  private details?: NativeDetails;
  private resizeObserver?: ResizeObserver;
  private measurementFrame?: number;
  private childNavigation?: AbortController;
  private minRows?: number;
  private graphic?: HTMLElement;
  private minColumns?: number;
  private sectionChildren?: MutationObserver;
  private currentLayout?: string;
  public get layout() { return this.currentLayout; }
  public set layout(value: string | undefined) {
    if (value === this.currentLayout) return;
    this.currentLayout = value;
    this.stopObservingSize();
    if (this.isConnected && this.shell) this.observeSize();
  }
  private get fixedRows() {
    return this.layout === "grid" && this.config ? requestedRows(this.config) : undefined;
  }

  static getConfigElement() { return document.createElement("native-more-info-card-editor"); }
  static getStubConfig(hass?: Hass, entities?: string[], entitiesFallback?: string[]) {
    return { entity: defaultEntity(hass, entities, entitiesFallback) };
  }
  private generation = 0;
  private registryGeneration = 0;
  private loading = false;
  private failed = false;
  private previewRequested = false;
  private inPicker = false;
  private get isPreview() { return this.previewRequested || this.inPicker; }
  private connection?: object;
  private wasOffline = false;
  private statusKey?: Message;
  private statusTextKey?: string;

  private get contentScale(): number {
    return (this.config?.zoom??DEFAULT_ZOOM)/DEFAULT_ZOOM;
  }

  private get layoutMinimumColumns(): number {
    return scaledMinimumColumns(minimumColumns(this.config,!!this.graphic),this.contentScale);
  }

  public setConfig(input: unknown): void {
    // HA sets preview only after setConfig. An empty picker draft must
    // show a prompt without mounting a device or choosing one on refresh.
    const config = validateConfig(input, true);
    if (this.config?.entity !== config.entity || (this.config?.view??"info") !== (config.view??"info") ||
        (config.view === "media_browser" && !sameLocation(this.config?.start_location,config.start_location))) {
      this.reset();
      this.minRows = undefined;
      this.minColumns = undefined;
    }
    if (this.inputConfig !== input) {
      releasePreviewSize(this,this.inputConfig);
      this.stopObservingSize();
    }
    const previousScale = this.contentScale;
    this.inputConfig = input as object;
    this.config = config;
    this.updateViewOptions?.(config);
    this.render();
    if (previousScale !== this.contentScale) this.measureSize();
  }

  public set hass(hass: Hass) {
    const themeChanged=this.currentHass?.themes!==hass.themes || this.currentHass?.selectedTheme!==hass.selectedTheme;
    this.currentHass = hass;
    this.render();
    // A native theme may change Sections row metrics without resizing the
    // shell. Re-measure once after HA commits the inherited CSS properties.
    if(themeChanged && this.isConnected && (this.native || this.alternate) && this.measurementFrame===undefined) {
      this.measurementFrame=requestAnimationFrame(()=>{
        this.measurementFrame=undefined;
        this.measureSize();
      });
    }
  }
  public get hass(): Hass | undefined { return this.currentHass; }

  public set preview(value: boolean) {
    const next = Boolean(value);
    if (this.previewRequested === next) return;
    this.previewRequested = next;
    this.reset();
    this.render();
  }
  public get preview(): boolean { return this.isPreview; }

  public connectedCallback(): void {
    // By card creates a bare element, without setting hui-card.preview.
    this.inPicker = !!cardHost(this, "hui-card-picker");
    this.render();
  }
  public disconnectedCallback(): void {
    this.inPicker = false;
    this.stopObservingSize();
    if(this.measurementFrame!==undefined)cancelAnimationFrame(this.measurementFrame);
    this.measurementFrame=undefined;
    this.reset();
  }

  public getGridOptions() {
    const preview = readPreviewSize(this);
    if (preview) return previewGridOptions(preview.minRows,preview.minColumns);
    return gridOptions(this.minRows,this.layoutMinimumColumns);
  }
  public getCardSize() {
    const preview = readPreviewSize(this);
    if (preview) return previewCardSize(preview.rows);
    const shell = this.shell;
    if (!shell || (!this.native && !this.alternate && !this.camera)) return cardSize();
    return cardSize(this.contentScale === 1 ? shell.offsetHeight : shell.getBoundingClientRect().height);
  }

  private stopObservingSize() {
    this.sectionChildren?.disconnect();
    this.sectionChildren = undefined;
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
  }

  private observeSize() {
    const shell = this.shell;
    if (this.resizeObserver || !shell) return;
    const fixed = this.fixedRows !== undefined;
    // Fill only a definite Sections cell. Keep automatic height and Masonry
    // in normal flow. A minimum lets HA grow the grid for non-shrinkable views.
    this.style.height = fixed ? "100%" : "";
    shell.style.minHeight = fixed ? "100%" : "";
    shell.style.alignContent = fixed && this.graphic ? "center" : "";
    const observer = this.resizeObserver = new ResizeObserver(() => this.measureSize());
    observer.observe(shell);
    if (!fixed) return;
    // When the shell is already full, only the slots change size. Observe
    // direct children, including Details as it is expanded or collapsed.
    for (const child of Array.from(shell.children)) observer.observe(child, {box:"border-box"});
    this.sectionChildren = new MutationObserver(records => {
      for (const record of records) {
        for (const node of Array.from(record.removedNodes)) if (node instanceof Element) observer.unobserve(node);
        for (const node of Array.from(record.addedNodes)) if (node instanceof Element) observer.observe(node, {box:"border-box"});
      }
      this.measureSize();
    });
    this.sectionChildren.observe(shell, {childList:true});
  }

  private measureSize() {
    // Report the native shell size. HA owns scrolling within its own views.
    if ((!this.native && !this.alternate && !this.camera) || !this.isConnected || !this.shell || !this.status?.hidden) return;
    if (this.heading?.isConnected) {
      // Leave HA's own padding intact. Only suppress a duplicate title gap.
      const padding = suppliesTitleSpacing(this.body!.firstElementChild) ? "0px" : "";
      if (this.heading.style.paddingBlockEnd !== padding) this.heading.style.paddingBlockEnd = padding;
    }
    const requested = this.fixedRows;
    const height = requested === undefined ? this.shell.getBoundingClientRect().height
      : intrinsicHeight(this.shell, this.contentScale);
    if (height <= 0) return;
    const metrics = gridMetrics(this);
    const rows = contentRows(height, metrics.row, metrics.gap);
    const minColumns = this.layoutMinimumColumns;
    let minRows = rows;
    const surface = this.graphic ?? (this.config?.view === "media_browser" ? this.alternate : undefined);
    const surfaceHeight = surface?.getBoundingClientRect().height;
    if (surface && surfaceHeight) {
      const fit = this.graphic
        ? fitGraphic(height, surfaceHeight, requested, metrics)
        : fitSurface(height, surfaceHeight, views.media_browser.viewportRows, requested, metrics, this.contentScale);
      minRows = fit.minRows;
      // The grid budget is in rendered pixels. Width and height set inside
      // the zoomed shell use local CSS pixels.
      let target = fit.target;
      if (target !== undefined && this.contentScale !== 1) target = Math.floor(target / this.contentScale);
      if (this.graphic) {
        // The visibility adapter already owns and restores this width cap.
        const cap = target === undefined ? "100%" : `min(100%, ${target}px)`;
        if (surface.style.maxWidth !== cap) surface.style.setProperty("max-width",cap,"important");
      } else {
        const viewport = target === undefined ? MEDIA_VIEWPORT : `${target}px`;
        if (surface.style.height !== viewport) surface.style.height = viewport;
      }
    }
    publishPreviewSize(this,this.inputConfig,{rows,minRows,minColumns});
    const widthChanged = minColumns !== (this.minColumns ?? minimumColumns(this.config));
    if (minRows === this.minRows && !widthChanged) return;
    this.minRows = minRows;
    this.minColumns = minColumns;
    // Auto height flows naturally. A responsive graphic or a zoom change can
    // change the width limit even if the height stays the same.
    if (this.layout==="grid" && (requested !== undefined || widthChanged)) {
      this.dispatchEvent(new CustomEvent("card-updated",{bubbles:true,composed:true}));
    }
  }

  private clearDetails() {
    this.details?.disconnect();
    this.details = undefined;
  }

  private syncDetails(hass: Hass) {
    const {entity, details = "hidden"} = this.config!;
    if (this.details?.mode !== details) this.clearDetails();
    if (details === "hidden") return;
    if (this.details) this.details.update(hass);
    else {
      // Only the edit dialog may toggle local Details in a preview. The
      // picker, suggestions and dashboard layout previews stay inert.
      const passive = this.isPreview && (this.inPicker || !cardHost(this, "hui-dialog-edit-card"));
      this.details = new NativeDetails(this.shell!, hass, entity, details, passive);
    }
  }

  private clearCamera() {
    this.camera?.disconnect();
    this.camera = undefined;
    this.cameraFailed = false;
  }

  private reset() {
    this.stopWatchingOptions?.();
    this.stopWatchingOptions = undefined;
    this.clearCamera();
    this.clearDetails();
    this.childNavigation?.abort();
    this.childNavigation = undefined;
    clearVisibility(this);
    releasePreviewSize(this,this.inputConfig);
    this.generation++;
    this.registryGeneration++;
    this.loading = false;
    this.failed = false;
    this.wasOffline = false;
    this.connection = undefined;
    this.visibility?.disconnect();
    this.visibility = undefined;
    this.graphic = undefined;
    if (this.shell) this.shell.style.alignContent = "";
    this.body?.replaceChildren();
    this.native = undefined;
    this.alternate = undefined;
    this.updateViewOptions = undefined;
    this.resumeMediaPath = undefined;
    this.viewer = undefined;
    if (this.body) this.body.inert = false;
    this.heading?.style.removeProperty("padding-block-end");
    this.clearStatus();
  }

  private ensureShell() {
    if (this.shell) return;
    // Light DOM preserves HA's actual event/context path and scoped registry.
    this.style.display = "block";
    this.shell = this.ownerDocument.createElement("ha-card");
    // Clip edge-to-edge content to HA's themed corners without creating
    // a scroll container. Native views retain their own scrolling.
    this.shell.style.overflow = "clip";
    // ha-card explicitly supports a slotted .card-header with its native
    // typography, color and inline padding. Only remove duplicated bottom
    // padding after inspecting the actual native content wrapper.
    this.heading = this.ownerDocument.createElement("h1");
    this.heading.className = "card-header";
    this.heading.style.overflowWrap = "anywhere";
    this.status = this.ownerDocument.createElement("div");
    this.status.className = "card-content";
    this.status.hidden = true;
    this.body = this.ownerDocument.createElement("div");
    this.shell.append(this.status, this.body);
    // Inert prevents all pointer/keyboard interaction in the native preview.
    // Capture command events as a second boundary before native ancestors
    // receive them (including when synthetic events are dispatched).
    for(const event of ["hass-action","cover-command","cover-drag-changed","toggle-edit-mode","click","pointerdown","keydown","change","input","show-dialog","hass-more-info"]) {
      this.body.addEventListener(event,e=>{
        if(this.isPreview || this.wasOffline || this.offline()){e.stopImmediatePropagation();e.preventDefault();}
      },true);
    }
    // Native child views need the dialog's navigation and header context.
    // Forward to the actual native dialog instead of replicating its
    // child stack. Normal show-dialog events are passed through.
    this.body.addEventListener("show-child-view",event=>{
      event.stopPropagation();
      if(this.isPreview || this.offline() || (!this.native && !this.alternate) || !this.config) return;
      this.childNavigation?.abort();
      const controller = this.childNavigation = new AbortController();
      const id = this.config.entity;
      openNativeChild(this, id, event, controller.signal, () => this.openMoreInfo(),
        () => this.isConnected && !this.isPreview && !this.offline() && this.config?.entity === id);
    });
    this.append(this.shell);
  }

  // Mirror Lovelace createEntityNotFoundWarning. Only NOT_RUNNING
  // selects the startup message, even when Core later reports STARTING.
  private showEntityWarning(hass: Hass) {
    const key = hass.config?.state === "NOT_RUNNING" ? "starting" : "missing";
    if (!customElements.get("hui-warning")) {
      this.showStatus(key);
      return;
    }
    // hui-warning renders its own card. Never nest it inside ha-card.
    if (!this.entityWarning) {
      this.clearStatus();
      this.entityWarning = this.ownerDocument.createElement("hui-warning");
      this.shell!.replaceWith(this.entityWarning);
    }
    const message = localize(hass, key);
    if (this.entityWarning.textContent !== message) this.entityWarning.textContent = message;
  }

  private clearStatus() {
    if (this.entityWarning) {
      this.entityWarning.replaceWith(this.shell!);
      this.entityWarning = undefined;
    }
    this.statusKey = undefined;
    if (this.status) {
      this.status.hidden = true;
      this.status.replaceChildren();
    }
  }

  private showStatus(key: Message) {
    const status = this.status!;
    const message = localize(this.currentHass, key);
    const retryLabel = key === "incompatible" ? localize(this.currentHass, "retry") : "";
    const openLabel = key === "incompatible" ? localize(this.currentHass, "open") : "";
    const textKey = JSON.stringify([message,retryLabel,openLabel]);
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
      retry.addEventListener("click", () => { this.failed = false; this.render(); });
      const more = this.ownerDocument.createElement("ha-button");
      more.textContent = openLabel;
      more.addEventListener("click", () => this.openMoreInfo());
      status.append(retry, more);
    }
  }

  private openMoreInfo() {
    if(!this.isConnected || this.isPreview || !this.config || this.offline())return;
    this.dispatchEvent(new CustomEvent("hass-more-info",{
      detail:{entityId:this.config.entity},bubbles:true,composed:true,
    }));
  }

  private offline() {
    return this.currentHass?.connected === false || this.currentHass?.connection?.connected === false;
  }

  private render(): void {
    if (!this.isConnected || !this.config || !this.currentHass) return;
    this.ensureShell();
    // Keep the native ha-card slots and controls in their existing light DOM.
    // CSS zoom participates in layout, so adjacent Sections cards can reflow.
    const zoom = this.contentScale === 1 ? "" : String(this.contentScale);
    if (this.shell!.style.zoom !== zoom) this.shell!.style.zoom = zoom;
    this.observeSize();
    const hass = this.currentHass;
    const id = this.config.entity;
    const entity = hass.states?.[id];
    const offline = this.offline();
    this.shell!.inert = offline;
    const title = cardName(this.config,hass);
    const heading=this.heading!;
    if (title) {
      if(heading.textContent!==title)heading.textContent=title;
      if(!heading.parentElement)this.shell!.prepend(heading);
    } else heading.remove();

    if (!id) {
      this.showStatus("select_entity");
      return;
    }
    const view = this.config.view ?? "info";
    // Like HA's native cards, render from HA's own state even if the
    // connection drops before mounting. Camera players can connect on
    // mount, and server-backed child views need a live connection.
    const fromState = view === "details" || (view === "info" && !id.startsWith("camera."));
    const reconnected = !offline && this.wasOffline;
    if (offline) {
      if (this.loading && (!fromState || !entity)) this.reset();
      this.clearCamera();
      if (!this.wasOffline) {
        this.childNavigation?.abort();
        this.registryGeneration++;
        releasePreviewSize(this,this.inputConfig);
      }
      this.clearStatus();
    }
    this.wasOffline = offline;
    this.body!.inert = offline || (view !== "info" && this.isPreview);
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
      const viewer = JSON.stringify([hass.user?.id,hass.user?.is_admin,hass.auth?.external?.config?.hasEntityAddTo]);
      if ((this.alternate || this.loading || this.failed) &&
          ((!fromState && reconnected) || this.viewer !== viewer || this.connection !== hass.connection)) {
        this.reset();
        this.wasOffline = offline;
        this.body!.inert = offline || this.isPreview;
      }
      if (!supportsView(view,hass,id)) {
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
    // Camera players can connect on mount, even inside inert containers.
    // Assist uses the normal inert native view with speech disabled by HA.
    if (view === "info" && this.isPreview && id.startsWith("camera.")) {
      this.body!.inert = true;
      if (entity.state === "unavailable" || entity.state === "unknown") {
        this.clearCamera();
        this.showStatus("no_still");
      } else {
        if (!this.camera) {
          this.camera = new CameraPreview(this.body!, hass, id, () => {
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
    if (this.failed) { this.showStatus("incompatible"); return; }
    if (!offline) this.showStatus("loading");
    if (this.loading) return;
    this.loading = true;
    const generation = this.generation;
    void loader.load().then(async () => {
      if (generation !== this.generation || !this.isConnected) return;
      // The socket can change while waiting for HA to define the element.
      if (this.offline() !== this.wasOffline) {
        this.render();
        if (generation !== this.generation) return;
      }
      if (view !== "info") {
        const current = () => generation === this.generation && this.isConnected &&
          (fromState || !this.offline());
        const pick = await loadView(this.ownerDocument,view,this.currentHass!,id);
        if (!current()) return;
        const spec = views[view];
        const entry = "entry" in spec ? await registryEntry(this.currentHass!,id) : undefined;
        if (!current()) return;
        if (view === "voice_assistants" && !entry) throw new Error("Missing registry entry");
        const body = this.body!;
        const { element, updateOptions } = createAlternate(body,view,id,this.currentHass!,pick,
          () => current() && !this.isPreview && this.alternate === element ? this.currentHass : undefined,
          this.resumeMediaPath, path => {
            if (!current() || this.alternate !== element || this.isPreview) return;
            this.reset();
            this.resumeMediaPath = path;
            this.render();
          }, this.config?.start_location);
        this.resumeMediaPath = undefined;
        if ("entry" in spec) element.entry = entry;
        this.alternate = element;
        this.updateViewOptions = updateOptions;
        updateOptions?.(this.config!);
        body.inert = this.offline() || this.isPreview;
        element.inert = this.isPreview;
        body.append(element);
        await element.updateComplete;
        if (!current()) return;
        embeddedSpacing(element);
        if (view === "history" && element.shadowRoot &&
            !element.shadowRoot.querySelector("ha-more-info-history,ha-more-info-logbook")) {
          throw new Error("No history or activity for this entity");
        }
        if ("refreshOnOptions" in spec) {
          this.stopWatchingOptions = watchOptions(this.currentHass!, id, () => {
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
      if (!this.currentHass?.states?.[id] || (this.offline() && !fromState)) { this.render(); return; }
      const native = createNativeInfo(this.ownerDocument, id, this.currentHass);
      // Do not mount unknown/scoped-registry mismatches as empty elements.
      if (!("entityId" in Object.getPrototypeOf(native))) throw new Error("Native view not upgraded");
      this.native = native;
      native.inert=this.isPreview;
      this.body!.append(native);
      this.stopObservingSize();
      this.observeSize();
      this.visibility = new NativeVisibility(native, this.isPreview ? roles=>{
        if(this.isPreview && this.config?.entity===id)publishVisibility(this,id,roles);
      } : undefined, graphic => {
        if (this.graphic && this.graphic !== graphic && this.graphic.isConnected &&
            this.graphic.style.maxWidth.startsWith("min(")) {
          this.graphic.style.setProperty("max-width","100%","important");
        }
        // Only a standalone graphic can use dashboard padding. More Info
        // also uses this token for gaps between controls in mixed layouts.
        if (graphic) native.style.setProperty("--ha-space-6", "var(--ha-space-4)");
        else native.style.removeProperty("--ha-space-6");
        this.graphic = graphic;
        this.shell!.style.alignContent = graphic && this.fixedRows !== undefined ? "center" : "";
        if (this.visibility && this.isConnected) this.measureSize();
      });
      this.visibility.update(this.config!, this.currentHass.states[id]);
      this.clearStatus();
      if (!this.offline()) this.fetchEntry(native, id);
      this.syncDetails(this.currentHass);
    }).catch(() => {
      if (generation !== this.generation || !this.isConnected) return;
      this.loading = false;
      this.failed = true;
      this.clearDetails();
      this.visibility?.disconnect();
      this.visibility = undefined;
      this.graphic = undefined;
      this.body?.replaceChildren();
      this.native = undefined;
      this.alternate = undefined;
      this.updateViewOptions = undefined;
      this.resumeMediaPath = undefined;
      this.render();
    });
  }

  private fetchEntry(native: NativeInfo, id: string) {
    const hass = this.currentHass!;
    this.connection = hass.connection;
    const generation = ++this.registryGeneration;
    void registryEntry(hass, id).then(entry => {
      if (generation === this.registryGeneration && this.native === native && this.isConnected && !this.offline()) {
        native.entry = entry;
        const state = this.currentHass?.states[id];
        if (state && this.config) this.visibility?.update(this.config,state);
      }
    });
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, NativeMoreInfoCard);
const catalog = window as Window & { customCards?: Array<{ type: string; name: string; description: string; preview?: boolean; getEntitySuggestion?: typeof entitySuggestion }> };
catalog.customCards ??= [];
if (!catalog.customCards.some(card => card.type === TAG)) catalog.customCards.push({
  type: TAG, name: "Native More Info Card",
  description: "Home Assistant’s native entity controls, directly on your dashboard.",
  preview: true,
  getEntitySuggestion: entitySuggestion,
});
