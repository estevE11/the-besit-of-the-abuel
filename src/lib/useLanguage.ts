import { useSyncExternalStore } from "react";
import { getLanguage, setLanguage, subscribeLanguage } from "./language";
export function useLanguage() {
  return {
    language: useSyncExternalStore(subscribeLanguage, getLanguage, () => "en"),
    setLanguage,
  };
}
