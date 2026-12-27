import { en } from "@/lib/i18n/en";
import { my } from "@/lib/i18n/my";

type Widen<T> = {
  [K in keyof T]: T[K] extends string ? string : Widen<T[K]>;
};

export type Dictionary = Widen<typeof my>;
export type Locale = "my" | "en";

export const DEFAULT_LOCALE: Locale = "my";
export const LOCALE_STORAGE_KEY = "mt_locale_v1";
export const LOCALES: readonly Locale[] = ["my", "en"];

/** Compile-time key parity: both dictionaries must define every UI key. */
export const dictionaries: Record<Locale, Dictionary> = { my, en };

export function isLocale(value: unknown): value is Locale {
  return value === "my" || value === "en";
}

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
}

export function getErrorMessageForLocale(locale: Locale, code: string): string {
  const messages = getDictionary(locale).errors as Record<string, string>;
  return messages[code] ?? messages.INTERNAL_ERROR;
}

export function getLocaleDisplayName(locale: Locale): string {
  return locale === "my" ? "မြန်မာ" : "English";
}
