import { cacheTag, revalidateTag, updateTag } from "next/cache";

/**
 * Only public, non-personalized data belongs in shared caches.
 * Private user data (history, favorites, preferences, profile) must never
 * be tagged or cached here.
 */
export const PUBLIC_CACHE_TAGS = {
  languages: "languages",
  publicConfig: "public-config",
} as const;

export function tagLanguages() {
  cacheTag(PUBLIC_CACHE_TAGS.languages);
}

export function revalidateLanguages(immediate = false) {
  if (immediate) {
    updateTag(PUBLIC_CACHE_TAGS.languages);
    return;
  }
  revalidateTag(PUBLIC_CACHE_TAGS.languages, "max");
}
