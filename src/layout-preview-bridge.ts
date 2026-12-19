import { gridOptions, pickerCardSize, PICKER_MAX_ROWS } from "./card-layout.ts";

// Compatibility boundary for HA 20261125.5's native Layout tab.
// The mounted dialog preview and the detached sizing probe share the current
// hui-card.config reference, even though the detached child is not reconfigured
// when the width slider moves. Never match by entity or serialized config.
type Card = HTMLElement & { preview?: boolean; layout?: string };
type HuiCard = HTMLElement & { config?: object };
type Measurement = { source: WeakRef<Card>; rows: number };
type Report = { key: object; rows: number | undefined };
const measurements = new WeakMap<object, Measurement>();
const probes = new Set<WeakRef<Card>>();
const reports = new WeakMap<Card, Report>();
const MAX_PROBES = 64;

function parentConfig(card: Card): object | undefined {
  const parent = card.parentElement as HuiCard | null;
  const config = parent?.localName === "hui-card" ? parent.config : undefined;
  return config && typeof config === "object" ? config : undefined;
}
function isProbe(card: Card): boolean {
  return card.preview === true && !card.isConnected && !card.layout &&
    card.parentElement?.localName === "hui-card" && !card.parentElement.isConnected;
}
function isDialogPreview(card: Card): boolean {
  if (!card.isConnected || card.preview !== true || card.layout !== "grid") return false;
  let element: Element | null = card;
  while (element) {
    if (element.localName === "hui-dialog-edit-card") return true;
    element = element.parentElement || ((element.getRootNode() as ShadowRoot).host ?? null);
  }
  return false;
}
function currentRows(key: object): number | undefined {
  const measurement = measurements.get(key);
  const source = measurement?.source.deref();
  if (!source || !isDialogPreview(source) || parentConfig(source) !== key) return undefined;
  return measurement?.rows;
}
function track(card: Card) {
  let found = false;
  for (const ref of probes) {
    const probe = ref.deref();
    if (!probe || !isProbe(probe)) probes.delete(ref);
    else if (probe === card) found = true;
  }
  if (!found) {
    if (probes.size >= MAX_PROBES) probes.delete(probes.values().next().value!);
    probes.add(new WeakRef(card));
  }
}
function notify(key: object) {
  const rows = currentRows(key);
  for (const ref of probes) {
    const probe = ref.deref();
    if (!probe || !isProbe(probe)) { probes.delete(ref); continue; }
    if (parentConfig(probe) !== key) continue;
    const previous = reports.get(probe);
    if (previous?.key === key && previous.rows === rows) continue;
    reports.set(probe, {key,rows});
    // Bubbles only through the detached hui-card; HA's layout editor listens
    // there. Never send this event to the mounted Masonry/dashboard tree.
    probe.dispatchEvent(new CustomEvent("card-updated",{bubbles:true,composed:true}));
  }
}
export function readPreviewRows(card: Card): number | undefined {
  if (typeof WeakRef === "undefined" || !isProbe(card)) return undefined;
  const key = parentConfig(card);
  if (!key) return undefined;
  track(card);
  const rows = currentRows(key);
  reports.set(card,{key,rows});
  return rows;
}
export function publishPreviewRows(card: Card, input: object | undefined, rows: number) {
  if (typeof WeakRef === "undefined" || !input || !isDialogPreview(card) || parentConfig(card) !== input) return;
  const current = measurements.get(input);
  if (current?.source.deref() === card && current.rows === rows) return;
  measurements.set(input,{source:new WeakRef(card),rows});
  // HA assigns the updated config to its detached parent during its Lit
  // update. Retry once on the next frame, never poll or mount another view.
  queueMicrotask(()=>notify(input));
  requestAnimationFrame(()=>notify(input));
}
export function releasePreviewRows(card: Card, input: object | undefined) {
  if (!input || measurements.get(input)?.source.deref() !== card) return;
  measurements.delete(input);
  queueMicrotask(()=>notify(input));
}
// The native graphic only supports eight rows. Scope its limit to detached
// editor metadata, never cap the actual mounted grid card.
export function previewGridOptions(rows: number,minColumns=6) {
  return {...gridOptions(Math.min(rows,PICKER_MAX_ROWS),minColumns),...(rows>=PICKER_MAX_ROWS?{max_rows:PICKER_MAX_ROWS}:{})};
}
export function previewCardSize(rows: number) { return pickerCardSize(Math.min(rows,PICKER_MAX_ROWS)); }
