import { spanish } from "./es.js";
import { APP_NAME } from "./brand.js";

export type Language = "en" | "es";
export const LANGUAGE_KEY = "daily-dump-language";
export function initialLanguage(
  saved: string | null,
  preferred: readonly string[],
): Language {
  if (saved === "en" || saved === "es") return saved;
  return preferred[0]?.toLowerCase().split("-")[0] === "es" ? "es" : "en";
}
function detectLanguage(): Language {
  if (typeof window === "undefined" || typeof navigator === "undefined")
    return "en";
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(LANGUAGE_KEY);
  } catch {}
  return initialLanguage(
    saved,
    navigator.languages?.length ? navigator.languages : [navigator.language],
  );
}
let language: Language = detectLanguage();
const listeners = new Set<() => void>();
export const getLanguage = () => language;
export const getLocale = () => (language === "es" ? "es-ES" : "en-GB");
export function subscribeLanguage(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function updateDocument() {
  if (typeof document === "undefined") return;
  document.documentElement.lang = language;
  document.title = APP_NAME;
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute(
      "content",
      language === "es"
        ? "Tus cagadas del día, registradas. Una app privada para ti y tu círculo más íntimo."
        : "Your daily ritual, documented. A private little poop tracker for you and your inner circle.",
    );
  document
    .querySelector('link[rel="manifest"]')
    ?.setAttribute(
      "href",
      language === "es" ? "/manifest-es.webmanifest" : "/manifest.webmanifest",
    );
}
export function setLanguage(next: Language, persist = true) {
  if (next !== "en" && next !== "es") return;
  if (persist) {
    try {
      localStorage.setItem(LANGUAGE_KEY, next);
    } catch {}
  }
  if (next === language) {
    updateDocument();
    return;
  }
  language = next;
  updateDocument();
  listeners.forEach((listener) => listener());
}
export function t(message: string | undefined): string {
  if (!message) return "";
  if (language === "en") return message;
  const key = message.trim();
  const translated = spanish[key];
  if (translated) return message.replace(key, translated);
  if (/^Password should be at least \d+ characters/.test(key))
    return "La contraseña debe tener al menos 10 caracteres.";
  if (/^Too big: expected string to have <=\d+ characters/.test(key))
    return "El texto es demasiado largo. Acórtalo e inténtalo de nuevo.";
  if (/^Invalid email/.test(key)) return "El correo electrónico no es válido.";
  return message;
}
export function tx(
  message: string,
  values: readonly (string | number)[],
): string {
  return t(message).replace(/\{(\d+)\}/g, (_match, index: string) =>
    String(values[Number(index)] ?? ""),
  );
}
export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat(getLocale(), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}
updateDocument();
if (typeof window !== "undefined")
  window.addEventListener("storage", (event) => {
    if (event.key === LANGUAGE_KEY)
      setLanguage(initialLanguage(event.newValue, navigator.languages), false);
  });
