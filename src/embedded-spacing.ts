// The dashboard already reserves the screen inset. Keep HA's inherited safe
// area intact for menus, fullscreen editors and other children. Match only
// the outer content of embedded views. Low specificity lets native layouts
// with their own padding (e.g. edge-to-edge video) win.
const rules = new WeakMap<Document, CSSStyleSheet>();

function compensatesInset(routed?: HTMLElement) {
  // A sticky footer can extend through the native bottom padding. Leave
  // both halves of that calculation alone while the footer is present.
  const footer = Array.from(routed?.shadowRoot?.children ?? [])
    .find(child => child.matches(".footer"));
  if (!footer) return false;
  const style = getComputedStyle(footer);
  return style.position === "sticky" && parseFloat(style.marginBottom) < 0;
}

export function embeddedSpacing(view: HTMLElement, routed?: HTMLElement) {
  const root = view.shadowRoot;
  if (!root || !("adoptedStyleSheets" in root) ||
      !view.matches("ha-more-info-info,ha-more-info-details,ha-more-info-related")) return;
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
    if (applied) root.adoptedStyleSheets = styles.filter(item => item !== sheet);
  } else if (!applied) {
    root.adoptedStyleSheets = [...styles, sheet];
  }
}
