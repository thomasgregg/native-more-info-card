// Home Assistant owns the actual dialog, child views, and nested navigation.
// Only a dialog opened from this dashboard card gets a different exit from
// its first child: close the native dialog instead of showing the duplicated
// entity info view. No global interception or private stack manipulation.
type ChildDetail = {
  viewTag: string;
  viewParams?: unknown;
};
type NativeDialog = HTMLElement & { closeDialog?: () => void };
type AdaptiveDialog = HTMLElement & { open?: boolean; preventScrimClose?: boolean };

function appRoot(source: HTMLElement): ShadowRoot | undefined {
  let node: Node = source;
  while (true) {
    const root = node.getRootNode();
    if (!(root instanceof ShadowRoot)) return undefined;
    if (root.host.localName === "home-assistant") return root;
    node = root.host;
  }
}

function childDetail(event: Event): ChildDetail | undefined {
  const detail = (event as CustomEvent).detail;
  return detail && typeof detail.viewTag === "string" && detail.viewTag.includes("-")
    ? detail : undefined;
}

// Use the rendered native child and its original params to confirm which
// view is active; a changed native structure fails open to HA's navigation.
function displayedChild(adaptive: AdaptiveDialog, detail: ChildDetail): HTMLElement | undefined {
  const wrapper = adaptive.querySelector(".child-view");
  const child = wrapper?.firstElementChild as (HTMLElement & { params?: unknown }) | null | undefined;
  return child?.localName === detail.viewTag && child.params === detail.viewParams ? child : undefined;
}

function trackCardDialog(
  root: ShadowRoot, dialog: NativeDialog, adaptive: AdaptiveDialog,
  initial: ChildDetail, signal: AbortSignal, current: () => boolean,
): void {
  if (typeof dialog.closeDialog !== "function" || signal.aborted) return;
  const stack = [initial];
  const lifetime = new AbortController();
  const options = {capture: true, signal:lifetime.signal};
  const dispose = () => {
    lifetime.abort();
    signal.removeEventListener("abort", dispose);
  };
  const stillOwned = () => !signal.aborted && current() &&
    dialog.isConnected && adaptive.open === true && dialog.shadowRoot?.querySelector("ha-adaptive-dialog") === adaptive;

  root.addEventListener("hass-more-info", dispose, options);
  dialog.addEventListener("dialog-closed", dispose, options);
  signal.addEventListener("abort", dispose, {once:true});
  // Observe only the native events for this particular dialog. HA itself
  // pushes/pops its stack; this tracks which Back action is our entry point.
  dialog.addEventListener("show-child-view", event => {
    if (!event.composedPath().includes(adaptive)) return;
    if (!stillOwned() || !displayedChild(adaptive, stack[stack.length-1])) { dispose(); return; }
    const detail = childDetail(event);
    if (!detail) { dispose(); return; }
    stack.push(detail);
  }, options);

  const back = (event: Event) => {
    if (!stillOwned()) { dispose(); return; }
    const active = displayedChild(adaptive, stack[stack.length-1]);
    if (!active) { dispose(); return; }
    if (stack.length > 1) {
      // Deeper Back/close-child-view goes to the previous native child.
      stack.pop();
      return;
    }
    // Preserve native safeguards for dirty states and another open modal.
    // In that case prefer HA's regular navigation rather than forcing close.
    if (adaptive.preventScrimClose !== false || typeof dialog.closeDialog !== "function") {
      dispose();
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    dispose();
    dialog.closeDialog();
  };
  dialog.addEventListener("click", event => {
    const headerBack = adaptive.querySelector('ha-icon-button-prev[slot="headerNavigationIcon"]');
    if (headerBack && event.composedPath().includes(headerBack)) back(event);
  }, options);
  // Some native children navigate back after completing a task. Respect the
  // same ownership/depth rule, without replacing their service actions.
  dialog.addEventListener("close-child-view", event => {
    if (event.composedPath().includes(adaptive)) back(event);
  }, options);
}

export function openNativeChild(
  source: HTMLElement, entityId: string, event: Event, signal: AbortSignal,
  open: () => void, current: () => boolean,
): void {
  const detail = childDetail(event);
  const root = appRoot(source);
  // A future HA version may no longer expose this structure. The normal
  // More Info dialog remains usable as the compatibility fallback.
  if (!root || !detail) { open(); return; }
  let frame = 0;
  let timeout: ReturnType<typeof setTimeout>;
  const cancel = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    signal.removeEventListener("abort", cancel);
    root.removeEventListener("hass-more-info", cancel, true);
    root.removeEventListener("dialog-closed", closed, true);
  };
  const closed = (e: Event) => {
    if ((e as CustomEvent).detail?.dialog === "ha-more-info-dialog") cancel();
  };
  if (signal.aborted || !current()) return;
  open();
  // Any subsequent More Info request supersedes this one, even if it is
  // from a different card. A close or reset also cancels pending forwarding.
  root.addEventListener("hass-more-info", cancel, true);
  root.addEventListener("dialog-closed", closed, true);
  signal.addEventListener("abort", cancel, {once:true});
  timeout = setTimeout(cancel, 5000);
  const forward = () => {
    if (!current() || signal.aborted) { cancel(); return; }
    const dialog = root.querySelector("ha-more-info-dialog") as NativeDialog | null;
    const adaptive = dialog?.shadowRoot?.querySelector("ha-adaptive-dialog") as AdaptiveDialog | null | undefined;
    const info = adaptive?.querySelector("ha-more-info-info") as (HTMLElement & {entityId?: string}) | null | undefined;
    if (dialog && adaptive?.open === true && info?.entityId === entityId && info.isConnected) {
      cancel();
      info.dispatchEvent(new CustomEvent("show-child-view", {
        detail, bubbles:true, composed:true,
      }));
      trackCardDialog(root, dialog, adaptive, detail, signal, current);
      return;
    }
    frame = requestAnimationFrame(forward);
  };
  // HA handles hass-more-info asynchronously, including on warm loads.
  frame = requestAnimationFrame(forward);
}
