import type { CardConfig } from "./types.ts";
import { optionEnabled } from "./visibility.ts";

// Predict conservatively when HA asks for size before the native view is
// mounted. These estimates are never used to set native component dimensions.
export function estimatedHeight(config?:CardConfig, controlSize=300):number {
  if(!config)return 480;
  let height=48; // HA's native dialog content padding.
  const sections=[
    optionEnabled(config,"show_state")?78:0,
    optionEnabled(config,"show_control")?controlSize:0,
    optionEnabled(config,"show_buttons")?64:0,
    // Favorites are conditional. Auto height accommodates extra favorites.
  ].filter(Boolean);
  height+=sections.reduce((sum,value)=>sum+value,0)+Math.max(0,sections.length-1)*24;
  if(optionEnabled(config,"show_name"))height+=48;
  return height;
}
export function gridOptions(config?:CardConfig) {
  // The actual height depends on width, capabilities and favorites. Keep the
  // native fit-content default, but prevent obviously insufficient fixed rows.
  return {columns:12,min_columns:6,rows:"auto" as const,min_rows:Math.min(8,Math.max(1,Math.ceil((estimatedHeight(config,170)+8)/64)))};
}
export function usesFixedRows(config:CardConfig):boolean {
  const grid=config.grid_options as {rows?:unknown}|undefined;
  const legacy=config.layout_options as {grid_rows?:unknown}|undefined;
  const rows=grid?.rows??legacy?.grid_rows;
  return typeof rows==="number"&&Number.isFinite(rows)&&rows>0;
}
