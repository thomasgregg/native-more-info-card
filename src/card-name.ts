import type { CardConfig,Hass } from "./types.ts";

// HA owns the entity's display name, including registry and device naming.
export function entityName(hass:Hass,id:string):string {
  const entity=hass.states?.[id];
  return entity ? hass.formatEntityName?.(entity) ||
    (typeof entity.attributes.friendly_name==="string" && entity.attributes.friendly_name || id) : id;
}

export function cardName(config:CardConfig,hass:Hass):string {
  return config.show_name===true ? config.name?.trim() || entityName(hass,config.entity) : "";
}
