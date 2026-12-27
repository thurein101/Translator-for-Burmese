"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR, { useSWRConfig } from "swr";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  clearGuestHistory,
  readGuestHistory,
} from "@/lib/api/guest-history";
import { useSession } from "@/lib/auth-client";

type HistoryPage = {
  items: TranslationCardItem[];
  nextCursor: string | null;
  hasMore: boolean;
};

type DeleteConfirmState =
  | { kind: "single"; item: TranslationCardItem }
  | { kind: "all" }
  | null;

function swrReadGuestHistory(): HistoryPage {
  return {
    items: readGuestHistory().map(({ localId, createdAt, ...rest }) => ({
      ...rest,
      id: localId,
      createdAt,
    })),
    nextCursor: null,
    hasMore: false,
  };
}

export function HistoryView({ languages }: { languages: readonly PublicLanguage[] }) {
  const { locale, t } = useLocale();
  const { data: session, isPending: sessionLoading } = useSession();
  const isAuthenticated = Boolean(session?.user);
  const { mutate } = useSWRConfig();
  const router = useRouter();
  const [cursor, setCursor] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [confirmState, setConfirmState] = useState<DeleteConfirmState>(null);
  const [error, setError] = useState<string | null>(null);

  const swrKey = isAuthenticated
    ? cursor
      ? `/api/history?cursor=${encodeURIComponent(cursor)}`
      : "/api/history"
    : "/api/guest-history";

  const { data, isLoading, mutate: mutateList } = useSWR<HistoryPage>(
    sessionLoading ? null : swrKey,
    isAuthenticated ? swrFetcher<HistoryPage> : swrReadGuestHistory,
  );

  const languageNames = useMemo(
    () => buildLanguageNameMap(languages, locale),
    [languages, locale],
  );

  function requestDelete(item: TranslationCardItem) {
    if (busyId || clearing) return;
    setConfirmState({ kind: "single", item });
  }

  function requestClearAll() {
    if (busyId || clearing || !data?.items.length) return;
    setConfirmState({ kind: "all" });
  }

  async function handleDelete(item: TranslationCardItem) {
    setBusyId(item.id);
    setError(null);
    try {
      if (isAuthenticated) {
        await apiFetch("/api/history", {
          method: "DELETE",
          body: JSON.stringify({ id: item.id }),
        });
        await mutateList();
        void mutate("/api/favorites");
      } else {
        clearGuestHistory();
        await mutateList();
      }
      toast.success(t.common.delete);
      setConfirmState(null);
    } catch (caught) {
      setError(getErrorMessage(caught, locale));
    } finally {
      setBusyId(null);
    }
  }

  async function handleClearAll() {
    setClearing(true);
    setError(null);
    try {
      if (isAuthenticated) {
        let nextCursor: string | null = null;
        for (;;) {
          const page: HistoryPage = await apiFetch<HistoryPage>(
            nextCursor ? `/api/history?cursor=${encodeURIComponent(nextCursor)}` : "/api/history",
            { method: "GET" },
          );
          for (const item of page.items) {
            await apiFetch("/api/history", {
              method: "DELETE",
              body: JSON.stringify({ id: item.id }),
            });
          }
          if (!page.hasMore || !page.nextCursor) break;
          nextCursor = page.nextCursor;
        }
        setCursor(null);
        await mutateList();
        void mutate("/api/favorites");
      } else {
        clearGuestHistory();
        await mutateList();
      }
      toast.success(t.common.delete);
      setConfirmState(null);
    } catch (caught) {
      setError(getErrorMessage(caught, locale));
    } finally {
      setClearing(false);
    }
  }

  const confirmingSingle = confirmState?.kind === "single" ? confirmState.item : null;
  const confirmingAll = confirmState?.kind === "all";
  const confirmBusy = confirmingSingle ? busyId === confirmingSingle.id : clearing;
  const confirmDisabled = Boolean(busyId || clearing);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <MotionSection className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{t.pages.historyTitle}</h1>
          <p className="text-sm text-muted-foreground">{t.pages.historyDesc}</p>
        </div>
        {data?.items.length ? (
          <Button
            type="button"
            variant="outline"
            onClick={requestClearAll}
            disabled={confirmDisabled || isLoading}
            className="text-destructive hover:text-destructive"
          >
            {t.history.clear}
          </Button>
        ) : null}
      </MotionSection>

      <GuestImportBanner />

      {!isAuthenticated && !sessionLoading ? (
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
            <MotionStaggerItem key={item.id}>
              <TranslationCard
                item={item}
                languageNames={languageNames}
                onUse={(selected) => {
                  storeTranslationForWorkspace(selected);
                  router.push("/");
                }}
                onDelete={requestDelete}
                busy={busyId === item.id || clearing}
              />
            </MotionStaggerItem>
          ))}
          {data.hasMore && data.nextCursor ? (
            <Button
              variant="outline"
              onClick={() => setCursor(data.nextCursor)}
              disabled={isLoading || confirmDisabled}
            >
              {t.common.loadMore}
            </Button>
          ) : null}
        </MotionStagger>
      ) : (
        <MotionSection className="rounded-xl border border-dashed bg-card/60 px-4 py-10 text-center text-sm text-muted-foreground">
          {t.empty.history}
        </MotionSection>
      )}

      <Dialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => {
          if (!open && !confirmBusy) setConfirmState(null);
        }}
      >
        <DialogContent showCloseButton={!confirmBusy}>
          <DialogHeader>
            <DialogTitle>
              {confirmingAll ? t.history.clearConfirmTitle : t.history.deleteConfirmTitle}
            </DialogTitle>
            <DialogDescription>
              {confirmingAll
                ? t.history.clearConfirmDescription
                : t.history.deleteConfirmDescription}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={confirmDisabled}
              onClick={() => setConfirmState(null)}
            >
              {t.history.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={confirmDisabled}
              onClick={() => {
                if (confirmingSingle) void handleDelete(confirmingSingle);
                else if (confirmingAll) void handleClearAll();
              }}
            >
              {confirmBusy ? t.common.loading : t.history.confirmDelete}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
