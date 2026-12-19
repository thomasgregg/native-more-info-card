import type { Hass } from "./types.ts";

const translations = {
  en: {
    entity: "Entity",
    show_name: "Show name",
    show_state: "Show state",
    show_control: "Show graphical control",
    show_buttons: "Show action buttons",
    show_favorites: "Show favorite positions",
    show_secondary_controls: "Show additional controls",
    show_history: "Show history",
    show_logbook: "Show activity",
    stop_hidden: "Hiding action buttons removes the Stop button from this card. Stop remains available in More Info.",
    loading: "Loading native controls…",
    missing: "Entity not available.",
    offline: "Home Assistant is disconnected.",
    incompatible: "Native controls could not be loaded. Open More Info or retry.",
    retry: "Retry",
    open: "Open More Info",
    preview: "Native cover controls are available on the dashboard.",
  },
  de: {
    entity: "Entität",
    show_name: "Name anzeigen",
    show_state: "Zustand anzeigen",
    show_control: "Grafische Steuerung anzeigen",
    show_buttons: "Aktionsschaltflächen anzeigen",
    show_favorites: "Favoritenpositionen anzeigen",
    show_secondary_controls: "Weitere Steuerungen anzeigen",
    show_history: "Verlauf anzeigen",
    show_logbook: "Aktivität anzeigen",
    stop_hidden: "Beim Ausblenden der Aktionsschaltflächen entfällt die Stopp-Schaltfläche auf dieser Karte. In Mehr Informationen bleibt Stopp verfügbar.",
    loading: "Native Steuerung wird geladen…",
    missing: "Entität nicht verfügbar.",
    offline: "Verbindung zu Home Assistant unterbrochen.",
    incompatible: "Native Steuerung konnte nicht geladen werden. Öffne Mehr Informationen oder versuche es erneut.",
    retry: "Erneut versuchen",
    open: "Mehr Informationen öffnen",
    preview: "Die native Rollladensteuerung ist auf dem Dashboard verfügbar.",
  },
};
export type Message = keyof typeof translations.en;
export function localize(hass: Hass | undefined, key: Message): string {
  const language = (hass?.locale?.language ?? hass?.language ?? "en").toLowerCase();
  return translations[language.split("-")[0] === "de" ? "de" : "en"][key];
}
