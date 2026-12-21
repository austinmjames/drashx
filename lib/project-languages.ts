const localePattern = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
const rtlLanguages = new Set(["ar", "arc", "ckb", "dv", "fa", "he", "ps", "sd", "ug", "ur", "yi"]);

export type ProjectTargetLanguage = {
  locale: string;
  label: string;
  direction: "rtl" | "ltr";
};

export function normalizeProjectLocale(value: string): string | null {
  const locale = value.trim().replace(/_/g, "-");
  const [language, ...rest] = locale.split("-");
  const normalized = [language.toLowerCase(), ...rest].join("-");
  if (!localePattern.test(normalized) || normalized.length > 32) return null;
  return normalized;
}

export function projectLanguageDirection(locale: string): "rtl" | "ltr" {
  const language = locale.split("-")[0]?.toLowerCase() ?? "";
  return rtlLanguages.has(language) ? "rtl" : "ltr";
}

export function projectLanguageLabel(locale: string, label: string): string | null {
  const name = label.replace(/\s+/g, " ").trim();
  if (!name || name.length > 80) return null;
  return name;
}

/** English stays on the existing project translation rows. Other targets are separate. */
export function isAdditionalProjectLanguage(locale: string): boolean {
  return locale !== "en" && !locale.startsWith("en-");
}
