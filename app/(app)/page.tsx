import { GuestImportBanner } from "@/components/shared/guest-import-banner";
import { TranslationWorkspace } from "@/components/translate/translation-workspace";
import { getCachedPublicLanguages } from "@/lib/data/languages";

export default async function TranslatePage() {
  const languages = await getCachedPublicLanguages();
  return (
    <div className="space-y-6">
      <GuestImportBanner />
      <TranslationWorkspace languages={languages} />
    </div>
  );
}
