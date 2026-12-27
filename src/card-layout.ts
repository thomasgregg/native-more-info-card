import type { CardConfig } from "./types.ts";

// Only the first surface in the body can supply the gap below the card title.
// HA centers the title inside a dialog header, even without host padding.
export function suppliesTitleSpacing(view: Element | null): boolean {
  if (!view) return false;
  if (view.localName === "ha-dialog-header") return view.getBoundingClientRect().height > 0;
  const padded = (element: Element) => {
    const style = getComputedStyle(element);
    return style.display !== "none" && style.display !== "contents" &&
      parseFloat(style.paddingBlockStart) > 0;
  };
  if (padded(view)) return true;
  // HA uses either a direct content wrapper or an outer domain container.
  const first = view.shadowRoot?.firstElementChild;
  const content = first?.matches(".container") ? first.firstElementChild : first;
  return !!content?.matches(".content") && padded(content);
}

// Home Assistant's card and Sections sizing contracts. The fallback is only
// metadata for a detached/loading Masonry card, never applied to the DOM.
const CARD_SIZE_UNIT=50;
export const UNMEASURED_CARD_SIZE=6;
// Native HA layout picker uses eight rows and translates card-size units
// through its default 56px row / 8px gap formula. Project the measured row
// count into that API's units rather than rounding a themed pixel height twice.
export const PICKER_MAX_ROWS=8;
const SECTION_COLUMNS=12;
export function pickerCardSize(rows:number):number {
  return ((rows-0.5)*64-8)/CARD_SIZE_UNIT;
}
export function cardSize(height?:number):number {
  return height && height>0 ? Math.max(1,Math.ceil(height/CARD_SIZE_UNIT)) : UNMEASURED_CARD_SIZE;
}
export function contentRows(height:number,rowHeight=56,rowGap=8):number {
  return Math.max(1,Math.ceil((height+rowGap)/(rowHeight+rowGap)));
}
export function gridOptions(minRows?:number,minColumns=6) {
  return {columns:SECTION_COLUMNS,min_columns:minColumns,rows:"auto" as const,...(minRows===undefined?{}:{min_rows:minRows})};
}
export function scaledMinimumColumns(columns:number,scale:number):number {
  // The card contents scale, but the grid gaps do not. Leave room for an
  // unscaled track when shrinking, independent of the current section width.
  const scaled = scale < 1 ? 1 + Math.ceil((columns-1)*scale) : Math.ceil(columns*scale);
  return Math.min(SECTION_COLUMNS, scaled);
}
// Sections publishes its row metrics as inherited custom properties. Fall
// back to the native HA defaults in detached/non-Sections preview contexts.
function pixels(value:string,fallback:number):number {
  const match=value.trim().match(/^(\d+(?:\.\d+)?)px$/);
  return match?Number(match[1]):fallback;
}
export function gridMetrics(element:HTMLElement) {
  const style=getComputedStyle(element);
  return {
    row: pixels(style.getPropertyValue("--row-height"),56)||56,
    gap: pixels(style.getPropertyValue("--row-gap"),8),
  };
}
export function requestedRows(config:CardConfig):number | undefined {
  const grid = config.grid_options as {rows?:unknown; min_rows?:number; max_rows?:number} | undefined;
  const legacy = config.layout_options as {grid_rows?:unknown; grid_min_rows?:number; grid_max_rows?:number} | undefined;
  const rows = grid ? grid.rows : legacy?.grid_rows;
  if (typeof rows !== "number" || !Number.isFinite(rows) || rows <= 0) return undefined;
  const min = grid ? grid.min_rows : legacy?.grid_min_rows;
  const max = grid ? grid.max_rows : legacy?.grid_max_rows;
  return Math.max(min && Number.isFinite(min) ? min : 1,
    Math.min(rows, max && Number.isFinite(max) ? max : rows));
}

// A filled card is taller than its contents. Measure the span of the slots
// separately so unused space never becomes part of the next row minimum.
export function intrinsicHeight(shell: HTMLElement, scale: number) {
  const first = shell.querySelector<HTMLElement>(":scope > :not([hidden])");
  const last = shell.lastElementChild;
  if (!first || !last) return shell.getBoundingClientRect().height;
  const style = getComputedStyle(shell);
  const edges = parseFloat(style.borderBlockStartWidth) + parseFloat(style.borderBlockEndWidth)
    + parseFloat(style.paddingBlockStart) + parseFloat(style.paddingBlockEnd);
  return last.getBoundingClientRect().bottom - first.getBoundingClientRect().top + edges * scale;
}

// Two rows describe the whole standalone card, including its theme insets.
// Retain at least one row for the control if a theme has very large insets.
export function fitGraphic(height:number, surface:number, requested:number | undefined,
  {row,gap}:{row:number;gap:number}) {
  const overhead = Math.max(0, height - surface);
  const minRows = Math.max(2, contentRows(overhead + row, row, gap));
  const rows = Math.max(minRows, requested ?? minRows);
  return { minRows, target: requested === undefined ? undefined : rows * (row + gap) - gap - overhead };
}

// Only adapters with a genuinely flexible surface can offer a lower
// minimum. Subtract the actual surrounding content (title, Back, padding)
// from the row budget. Never derive the floor from the requested height.
export function fitSurface(height: number, surface: number, minimum: number,
  requested: number | undefined, {row,gap}: {row:number;gap:number}, minimumScale=1) {
  const overhead = Math.max(0, height - surface);
  const span = (rows:number) => rows * (row + gap) - gap;
  const minimumHeight = span(minimum)*minimumScale;
  const floor = Math.min(surface, minimumHeight);
  return {
    minRows: contentRows(overhead + floor, row, gap),
    target: requested === undefined ? undefined :
      Math.max(minimumHeight, Math.floor(span(requested) - overhead)),
  };
}
