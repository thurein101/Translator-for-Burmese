"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale } from "@/components/providers/locale-provider";
import { apiFetch, swrFetcher } from "@/components/shared/api-client";
import { ErrorBanner, getErrorMessage } from "@/components/shared/error-banner";
import { GuestImportBanner } from "@/components/shared/guest-import-banner";
import {
  buildLanguageNameMap,
  storeTranslationForWorkspace,
} from "@/components/shared/language-name-map";
import { MotionSection, MotionStagger, MotionStaggerItem } from "@/components/shared/motion";
import type { PublicLanguage } from "@/components/shared/language-select";
import {
  TranslationCard,
  type TranslationCardItem,
} from "@/components/shared/translation-card";
import { useSession } from "@/lib/auth-client";

type FavoritesPage = {
  items: Array<TranslationCardItem & { favoriteId: string }>;
  nextCursor: string | null;
  hasMore: boolean;
};

export function FavoritesView({ languages }: { languages: readonly PublicLanguage[] }) {
  const { locale, t } = useLocale();
  const { data: session, isPending } = useSession();
  const isAuthenticated = Boolean(session?.user);
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, mutate } = useSWR<FavoritesPage>(
    !isPending && isAuthenticated ? "/api/favorites" : null,
    swrFetcher<FavoritesPage>,
  );

  const languageNames = useMemo(
    () => buildLanguageNameMap(languages, locale),
    [languages, locale],
  );

  async function handleUnfavorite(item: TranslationCardItem) {
    setBusyId(item.id);
    setError(null);
    try {
      await apiFetch("/api/favorites", {
        method: "DELETE",
        body: JSON.stringify({ translationId: item.id }),
      });
      await mutate();
      toast.success(t.workspace.unfavorite);
    } catch (caught) {
      setError(getErrorMessage(caught, locale));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <MotionSection>
        <h1 className="text-2xl font-semibold tracking-tight">{t.pages.favoritesTitle}</h1>
        <p className="text-sm text-muted-foreground">{t.pages.favoritesDesc}</p>
      </MotionSection>

      <GuestImportBanner />

      {!isAuthenticated && !isPending ? (
        <p className="rounded-lg border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          {t.empty.guestHint}
        </p>
      ) : null}

      <ErrorBanner message={error} />

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : data?.items.length ? (
        <MotionStagger className="space-y-3">
          {data.items.map((item) => (
            <MotionStaggerItem key={item.favoriteId}>
              <TranslationCard
                item={{ ...item, isFavorite: true }}
                languageNames={languageNames}
                onUse={(selected) => {
                  storeTranslationForWorkspace(selected);
                  router.push("/");
                }}
                onUnfavorite={handleUnfavorite}
                busy={busyId === item.id}
              />
            </MotionStaggerItem>
          ))}
        </MotionStagger>
      ) : (
        <MotionSection className="rounded-xl border border-dashed bg-card/60 px-4 py-10 text-center text-sm text-muted-foreground">
          {t.empty.favorites}
        </MotionSection>
      )}
    </div>
  );
}
