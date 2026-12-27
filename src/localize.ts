import type { Hass } from "./types.ts";
import en from "./translations/en.ts";
import de from "./translations/de.ts";
import fr from "./translations/fr.ts";

export type Message = keyof typeof en;
export type Dictionary = Partial<Record<Message, string>>;
export const translations = { en, de, fr } satisfies Record<string, Record<Message, string>>;

// Only reuse native keys with the same semantics, verified against the
// supported HA frontend. If a lazy translation bundle is absent or a key
// changes, the card's own translations remain usable.
const nativeKeys: Partial<Record<Message, string>> = {
  starting: "ui.panel.lovelace.warning.starting",
  missing: "ui.card.common.entity_not_found",
  entity: "ui.panel.lovelace.editor.card.generic.entity",
  name: "ui.panel.lovelace.editor.card.generic.name",
  show_name: "ui.panel.lovelace.editor.card.generic.show_name",
  show_state: "ui.panel.lovelace.editor.card.generic.show_state",
  open: "ui.panel.lovelace.cards.show_more_info",
  retry: "ui.common.retry",
  media_browser: "ui.card.media_player.browse_media",
  media_title: "ui.components.media-browser.media-player-browser",
  clean_areas: "ui.dialogs.more_info_control.vacuum.clean_areas",
  related: "ui.dialogs.more_info_control.related",
  add_to: "ui.dialogs.more_info_control.add_to.item",
  voice_assistants: "ui.dialogs.entity_registry.editor.voice_assistants",
  details: "ui.dialogs.more_info_control.details",
  toggle_yaml: "ui.dialogs.more_info_control.toggle_yaml_mode",
};

export function languageOf(hass?: Hass): string {
  return (hass?.locale?.language || hass?.language || "en").trim().toLowerCase().replace(/_/g,"-") || "en";
}

export function dictionaryMessage(dictionary: Dictionary | undefined, key: Message): string {
  return dictionary?.[key]?.trim() || en[key];
}

export function localize(hass: Hass | undefined, key: Message): string {
  const language=languageOf(hass).split("-")[0];
  const dictionary=Object.hasOwn(translations,language) ? translations[language as keyof typeof translations] : undefined;
  const fallback=dictionaryMessage(dictionary,key);
  const nativeKey=nativeKeys[key];
  if(nativeKey && hass?.localize) {
    const native=hass.localize(nativeKey);
    // HA may return an untranslated English string, the key itself, or
    // undefined while translations load. Prefer a known local translation
    // to the English native fallback (e.g. French Retry in 20261125.5).
    if(typeof native==="string" && native.trim() && native!==nativeKey &&
        !(language!=="en" && dictionary && native===en[key] && fallback!==en[key])) return native;
  }
  return fallback;
}
