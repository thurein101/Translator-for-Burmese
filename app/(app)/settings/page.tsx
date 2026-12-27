import type { Metadata } from "next";
import { SettingsView } from "@/components/settings/settings-view";
import { getCachedPublicLanguages } from "@/lib/data/languages";
import { my } from "@/lib/i18n/my";

export const metadata: Metadata = { title: my.pages.settingsTitle };

export default async function SettingsPage() {
  const languages = await getCachedPublicLanguages();
  return <SettingsView languages={languages} />;
}
