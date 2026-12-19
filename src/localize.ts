import type { Hass } from "./types.ts";

const translations = {
  en: {
    loading: "Loading native controls…",
    missing: "Entity not available.",
    offline: "Home Assistant is disconnected.",
    incompatible: "Native controls could not be loaded. Open More Info or retry.",
    retry: "Retry",
    open: "Open More Info",
    preview: "Native cover controls are available on the dashboard.",
  },
  de: {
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
