// HA's native dialog owns the child-view stack and the child header actions.
// The embedded info view has no such ancestor. Open the real dialog through
// HA's normal event, then forward the original child-view request to its
// matching native info view once HA has mounted it. No private methods,
// synthetic clicks, global patches, or replicated domain navigation.
function appRoot(source: HTMLElement): ShadowRoot | undefined {
  let node: Node = source;
  while (true) {
    const root = node.getRootNode();
    if (!(root instanceof ShadowRoot)) return undefined;
    if (root.host.localName === "home-assistant") return root;
    node = root.host;
  }
}

function childDetail(event: Event): unknown {
  const detail = (event as CustomEvent).detail;
  return detail && typeof detail.viewTag === "string" && detail.viewTag.includes("-")
    ? detail : undefined;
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
    const dialog = root.querySelector("ha-more-info-dialog");
    const adaptive = dialog?.shadowRoot?.querySelector("ha-adaptive-dialog") as (HTMLElement & {open?: boolean}) | null | undefined;
    const info = adaptive?.querySelector("ha-more-info-info") as (HTMLElement & {entityId?: string}) | null | undefined;
    if (adaptive?.open === true && info?.entityId === entityId && info.isConnected) {
      cancel();
      info.dispatchEvent(new CustomEvent("show-child-view", {
        detail, bubbles:true, composed:true,
      }));
      return;
    }
    frame = requestAnimationFrame(forward);
  };
  // HA handles hass-more-info asynchronously, including on warm loads.
  frame = requestAnimationFrame(forward);
}
