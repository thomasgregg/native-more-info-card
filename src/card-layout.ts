import type { CardConfig } from "./types.ts";

// Home Assistant's card and Sections sizing contracts. The fallback is only
// metadata for a detached/loading Masonry card, never applied to the DOM.
const CARD_SIZE_UNIT=50;
export const UNMEASURED_CARD_SIZE=6;
export function cardSize(height?:number):number {
  return height && height>0 ? Math.max(1,Math.ceil(height/CARD_SIZE_UNIT)) : UNMEASURED_CARD_SIZE;
}
export function contentRows(height:number,rowHeight=56,rowGap=8):number {
  return Math.max(1,Math.ceil((height+rowGap)/(rowHeight+rowGap)));
}
export function gridOptions(minRows?:number) {
  return {columns:12,min_columns:6,rows:"auto" as const,...(minRows===undefined?{}:{min_rows:minRows})};
}
// Sections publishes its row metrics as inherited custom properties. Fall
// back to the native HA defaults in detached/non-Sections preview contexts.
function pixels(value:string,fallback:number):number {
  const match=value.trim().match(/^(\d+(?:\.\d+)?)px$/);
  return match?Number(match[1]):fallback;
}
export function measuredRows(element:HTMLElement,height:number):number {
  const style=getComputedStyle(element);
  return contentRows(height,pixels(style.getPropertyValue("--row-height"),56)||56,pixels(style.getPropertyValue("--row-gap"),8));
}
export function fixedGridRows(config:CardConfig):boolean {
  const rows=(config.grid_options as {rows?:unknown}|undefined)?.rows ??
    (config.layout_options as {grid_rows?:unknown}|undefined)?.grid_rows;
  return typeof rows==="number"&&Number.isFinite(rows)&&rows>0;
}
