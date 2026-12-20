import { VISIBILITY_OPTIONS, type VisibilityOption } from "./visibility.ts";

type Report = {source: WeakRef<HTMLElement>; entity: string; options: VisibilityOption[]};
const reports = new WeakMap<Element,Report>();
export function cardHost(node: Element, tag: "hui-dialog-edit-card" | "hui-card-picker"): Element | undefined {
  let el: Element | null = node;
  while(el) {
    if(el.localName===tag)return el;
    el = el.parentElement || ((el.getRootNode() as ShadowRoot).host ?? null);
  }
}
const dialogOf = (node: Element) => cardHost(node, "hui-dialog-edit-card");
const eventName = "native-more-info-visibility-changed";
export function publishVisibility(card: HTMLElement, entity: string, roles: Set<VisibilityOption>) {
  const dialog=dialogOf(card);
  if(!dialog || !card.isConnected)return;
  const options=VISIBILITY_OPTIONS.filter(option=>roles.has(option));
  const old=reports.get(dialog);
  if(old?.source.deref()===card && old.entity===entity && old.options.join()===options.join())return;
  reports.set(dialog,{source:new WeakRef(card),entity,options});
  dialog.dispatchEvent(new Event(eventName));
}
export function clearVisibility(card: HTMLElement) {
  const dialog=dialogOf(card);
  if(!dialog || reports.get(dialog)?.source.deref()!==card)return;
  reports.delete(dialog);
  dialog.dispatchEvent(new Event(eventName));
}
export function readVisibility(editor: HTMLElement, entity: string): VisibilityOption[] | undefined {
  const dialog=dialogOf(editor);
  const report=dialog && reports.get(dialog);
  const source=report?.source.deref();
  if(report?.entity===entity && source?.isConnected && dialogOf(source)===dialog)return report.options;
}
export function watchVisibility(editor: HTMLElement, callback: ()=>void): ()=>void {
  const dialog=dialogOf(editor);
  dialog?.addEventListener(eventName,callback);
  return ()=>dialog?.removeEventListener(eventName,callback);
}
