"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { apiFetch, swrFetcher } from "@/components/shared/api-client";
import { useSession } from "@/lib/auth-client";
import {
  DEFAULT_LOCALE,
  getDictionary,
  isLocale,
  LOCALE_STORAGE_KEY,
  type Dictionary,
  type Locale,
} from "@/lib/i18n";

const LOCALE_CHANGE_EVENT = "mt:locale-change";

type PreferencesPayload = {
  defaultSourceLanguage: string;
  defaultTargetLanguage: string;
  interfaceLanguage: Locale;
  themePreference: string;
};

type LocaleContextValue = {
  locale: Locale;
  t: Dictionary;
  setLocale: (next: Locale) => void;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

function subscribeToLocale(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(LOCALE_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(LOCALE_CHANGE_EVENT, callback);
  };
}

/** Returns null when no explicit local choice has been saved. */
function getStoredLocale(): Locale | null {
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(raw) ? raw : null;
  } catch {
    return null;
  }
}

function getServerLocale(): Locale | null {
  return null;
}

function titleForPath(pathname: string, t: Dictionary): string {
  const titles: Record<string, string> = {
    "/": t.meta.title,
    "/history": `${t.pages.historyTitle} | ${t.brand}`,
    "/favorites": `${t.pages.favoritesTitle} | ${t.brand}`,
    "/settings": `${t.pages.settingsTitle} | ${t.brand}`,
    "/login": `${t.pages.loginTitle} | ${t.brand}`,
    "/register": `${t.pages.registerTitle} | ${t.brand}`,
    "/forgot-password": `${t.auth.forgotTitle} | ${t.brand}`,
    "/verify-email": `${t.auth.verifyTitle} | ${t.brand}`,
  };
  return titles[pathname] ?? t.meta.title;
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  // useSyncExternalStore returns the Burmese server default during SSR and
  // hydration, then picks up localStorage / server preferences without mismatch.
  const storedLocale = useSyncExternalStore(
    subscribeToLocale,
    getStoredLocale,
    getServerLocale,
  );
  const pathname = usePathname();
  const { data: session } = useSession();
  const isAuthenticated = Boolean(session?.user);

  const { data: serverPreferences } = useSWR<PreferencesPayload>(
    isAuthenticated ? "/api/preferences" : null,
    swrFetcher,
  );

  const locale: Locale =
    storedLocale ??
    (isLocale(serverPreferences?.interfaceLanguage)
      ? serverPreferences.interfaceLanguage
      : DEFAULT_LOCALE);

  useEffect(() => {
    const t = getDictionary(locale);
    const expectedTitle = titleForPath(pathname, t);
    document.documentElement.lang = locale;
    document.documentElement.dataset.locale = locale;
    document.title = expectedTitle;

    // Next.js static metadata uses the Burmese server default and can overwrite
    // document.title after mount/navigation; keep it aligned with the active locale.
    const observer = new MutationObserver(() => {
      if (document.title !== expectedTitle) {
        document.title = expectedTitle;
      }
    });
    observer.observe(document.head, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [locale, pathname]);

  const setLocale = useCallback(
    (next: Locale) => {
      if (!isLocale(next)) return;
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors.
      }
      window.dispatchEvent(new Event(LOCALE_CHANGE_EVENT));
      if (isAuthenticated) {
        void (async () => {
          try {
            const current = await apiFetch<PreferencesPayload>("/api/preferences");
            await apiFetch("/api/preferences", {
              method: "PUT",
              body: JSON.stringify({
                defaultSourceLanguage: current.defaultSourceLanguage,
                defaultTargetLanguage: current.defaultTargetLanguage,
                interfaceLanguage: next,
                themePreference: current.themePreference,
              }),
            });
          } catch {
            // Local choice remains active even if preference sync fails.
          }
        })();
      }
    },
    [isAuthenticated],
  );

  const value = useMemo<LocaleContextValue>(
    () => ({ locale, t: getDictionary(locale), setLocale }),
    [locale, setLocale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error("useLocale must be used within LocaleProvider");
  }
  return context;
}
