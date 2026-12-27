import type { Metadata } from "next";
import { FavoritesView } from "@/components/favorites/favorites-view";
import { getCachedPublicLanguages } from "@/lib/data/languages";
import { my } from "@/lib/i18n/my";

export const metadata: Metadata = { title: my.pages.favoritesTitle };

export default async function FavoritesPage() {
  const languages = await getCachedPublicLanguages();
  return <FavoritesView languages={languages} />;
}
