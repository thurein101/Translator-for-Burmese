import {
  languageDisplayName,
  type PublicLanguage,
} from "@/components/shared/language-select";
import type { Locale } from "@/lib/i18n";

export function buildLanguageNameMap(
  languages: readonly PublicLanguage[],
  locale: Locale,
): Record<string, string> {
  return Object.fromEntries(
    languages.map((language) => [language.code, languageDisplayName(language, locale)]),
  );
}

export function storeTranslationForWorkspace(item: {
  sourceText: string;
  sourceLanguage: string;
  targetLanguage: string;
}): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem("mt:use-translation", JSON.stringify(item));
}
