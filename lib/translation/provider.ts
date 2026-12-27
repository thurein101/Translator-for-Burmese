import { MyMemoryTranslationProvider } from "@/lib/translation/mymemory-translation.provider";
import type { TranslationProvider } from "@/lib/translation/types";

/**
 * Single place to swap translation providers.
 * MyMemory is the active free provider (no billing required).
 */
export function getTranslationProvider(): TranslationProvider {
  return new MyMemoryTranslationProvider();
}
