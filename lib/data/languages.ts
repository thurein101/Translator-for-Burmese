import { cacheLife, cacheTag } from "next/cache";
import { PUBLIC_CACHE_TAGS } from "@/lib/cache_tag";
import { getPublicLanguages } from "@/lib/translation/language-registry";

/** Public, non-personalized language metadata — safe for shared cache. */
export async function getCachedPublicLanguages() {
  "use cache";
  cacheTag(PUBLIC_CACHE_TAGS.languages);
  cacheLife("days");
  return getPublicLanguages();
}
