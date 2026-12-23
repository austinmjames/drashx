import { languageDirection } from "@/lib/language-availability";

export type ScriptureLang = "he" | "grc" | "ar" | "en";

export function scriptureHtmlLang(languageCode: string): ScriptureLang | string {
  const base = languageCode.split("-")[0]?.toLowerCase() ?? "";
  if (base === "hbo" || base === "he") return "he";
  if (base === "grc") return "grc";
  if (base === "ar") return "ar";
  if (base === "en") return "en";
  return languageCode || "und";
}

export function scriptureDirection(languageCode: string, stored?: "rtl" | "ltr"): "rtl" | "ltr" {
  return languageDirection(languageCode, stored);
}

export function scriptureScriptClass(languageCode: string, direction?: "rtl" | "ltr"): string {
  const lang = scriptureHtmlLang(languageCode);
  if (lang === "he") return "scripture-he text-right";
  if (lang === "ar") return "scripture-ar text-right";
  if (lang === "grc") return "scripture-grc";
  if (lang === "en") return "scripture-en";
  return direction === "rtl" || scriptureDirection(languageCode, direction) === "rtl" ? "scripture-ar text-right" : "scripture-en";
}

export function scriptureSearchLang(languageCode: string): "hbo" | "grc" | "ar" | "en" {
  const lang = scriptureHtmlLang(languageCode);
  if (lang === "he") return "hbo";
  if (lang === "grc" || lang === "ar" || lang === "en") return lang;
  return "en";
}

export function wordStudyLang(languageCode: string): "he" | "grc" | null {
  const lang = scriptureHtmlLang(languageCode);
  return lang === "he" || lang === "grc" ? lang : null;
}
