"use client";

import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getErrorMessage } from "@/components/shared/error-banner";
import { MotionSection } from "@/components/shared/motion";
import { useLocale } from "@/components/providers/locale-provider";
import { importGuestHistory } from "@/app/actions/guest-import";
import {
  clearGuestHistory,
  readGuestHistory,
  type GuestHistoryEntry,
} from "@/lib/api/guest-history";
import { useSession } from "@/lib/auth-client";

function swrReadGuestHistory(): GuestHistoryEntry[] {
  return readGuestHistory();
}

export function GuestImportBanner() {
  const { data: session } = useSession();
  const { locale, t } = useLocale();
  const [dismissed, setDismissed] = useState(
    () =>
      typeof window !== "undefined" &&
      window.sessionStorage.getItem("mt_guest_import_dismissed") === "1",
  );
  const [importing, setImporting] = useState(false);
  const { data: guestHistory, mutate } = useSWR<GuestHistoryEntry[]>(
    session?.user ? "/api/guest-history" : null,
    swrReadGuestHistory,
  );

  if (!session?.user || dismissed || !guestHistory?.length) return null;

  async function handleImport() {
    setImporting(true);
    try {
      const entries = readGuestHistory().map(
        ({
          sourceText,
          translatedText,
          sourceLanguage,
          targetLanguage,
          detectedLanguage,
          provider,
          inputType,
        }) => ({
          sourceText,
          translatedText,
          sourceLanguage,
          targetLanguage,
          detectedLanguage,
          provider,
          inputType,
        }),
      );
      const result = await importGuestHistory(entries);
      if (!result.success) {
        toast.error(getErrorMessage(result, locale));
        return;
      }
      clearGuestHistory();
      await mutate([], { revalidate: false });
      window.sessionStorage.setItem("mt_guest_import_dismissed", "1");
      setDismissed(true);
      toast.success(t.guestImport.success);
    } catch (error) {
      toast.error(getErrorMessage(error, locale));
    } finally {
      setImporting(false);
    }
  }

  function handleSkip() {
    window.sessionStorage.setItem("mt_guest_import_dismissed", "1");
    setDismissed(true);
  }

  return (
    <MotionSection className="mb-6">
      <Card className="border-foreground/20 bg-accent/50">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-semibold">{t.guestImport.title}</p>
            <p className="text-xs text-muted-foreground">
              {t.guestImport.description}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={handleImport} disabled={importing}>
              {t.guestImport.import}
            </Button>
            <Button size="sm" variant="ghost" onClick={handleSkip} disabled={importing}>
              {t.guestImport.skip}
            </Button>
          </div>
        </CardContent>
      </Card>
    </MotionSection>
  );
}
