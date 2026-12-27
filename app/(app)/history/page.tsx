import type { Metadata } from "next";
import { HistoryView } from "@/components/history/history-view";
import { getCachedPublicLanguages } from "@/lib/data/languages";
import { my } from "@/lib/i18n/my";

export const metadata: Metadata = { title: my.pages.historyTitle };

export default async function HistoryPage() {
  const languages = await getCachedPublicLanguages();
  return <HistoryView languages={languages} />;
}
