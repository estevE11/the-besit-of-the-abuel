import { Languages } from "lucide-react";
import { useLanguage } from "../lib/useLanguage";
import { t, type Language } from "../lib/language";
export default function LanguageSelect({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { language, setLanguage } = useLanguage();
  return (
    <label className={`language-select ${compact ? "compact" : ""}`}>
      <Languages size={compact ? 15 : 19} aria-hidden="true" />
      {!compact && <span>{t("App language")}</span>}
      <select
        value={language}
        aria-label={t("App language")}
        onChange={(event) => setLanguage(event.target.value as Language)}
      >
        <option value="en" lang="en">
          {compact ? "EN" : "English"}
        </option>
        <option value="es" lang="es">
          {compact ? "ES" : "Español"}
        </option>
      </select>
    </label>
  );
}
