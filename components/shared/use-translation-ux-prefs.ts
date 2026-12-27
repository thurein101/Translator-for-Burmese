"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  DEFAULT_TRANSLATION_UX_PREFS,
  readTranslationUxPrefs,
  subscribeTranslationUxPrefs,
  writeTranslationUxPrefs,
  type TranslationUxPrefs,
} from "@/lib/translation/translation-ux-prefs";

export function useTranslationUxPrefs() {
  const prefs = useSyncExternalStore(
    subscribeTranslationUxPrefs,
    readTranslationUxPrefs,
    () => DEFAULT_TRANSLATION_UX_PREFS,
  );

  const update = useCallback((patch: Partial<TranslationUxPrefs>) => {
    writeTranslationUxPrefs(patch);
  }, []);

  return { prefs, update };
}
