export const TRANSLATION_UX_PREFS_KEY = "mt_translation_ux_v1";

export type TranslationMode = "manual" | "auto";

export type TranslationUxPrefs = {
  mode: TranslationMode;
  autoDelayMs: 700 | 800 | 900 | 1000;
  minChars: number;
  autoVoicePlayback: boolean;
};

export const DEFAULT_TRANSLATION_UX_PREFS: TranslationUxPrefs = {
  mode: "manual",
  autoDelayMs: 800,
  minChars: 2,
  autoVoicePlayback: false,
};

const DELAYS = new Set([700, 800, 900, 1000]);

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function normalizeTranslationUxPrefs(
  value: unknown,
): TranslationUxPrefs {
  if (!value || typeof value !== "object") return DEFAULT_TRANSLATION_UX_PREFS;
  const v = value as Partial<Record<keyof TranslationUxPrefs, unknown>>;
  const mode = v.mode === "auto" ? "auto" : "manual";
  const autoDelayMs =
    typeof v.autoDelayMs === "number" && DELAYS.has(v.autoDelayMs)
      ? (v.autoDelayMs as TranslationUxPrefs["autoDelayMs"])
      : DEFAULT_TRANSLATION_UX_PREFS.autoDelayMs;
  const minChars =
    typeof v.minChars === "number" && Number.isFinite(v.minChars)
      ? Math.min(20, Math.max(1, Math.floor(v.minChars)))
      : DEFAULT_TRANSLATION_UX_PREFS.minChars;
  const autoVoicePlayback = v.autoVoicePlayback === true;
  return { mode, autoDelayMs, minChars, autoVoicePlayback };
}

// useSyncExternalStore requires a stable getSnapshot result between changes.
let cachedRaw: string | null = null;
let cachedPrefs: TranslationUxPrefs = DEFAULT_TRANSLATION_UX_PREFS;

export function readTranslationUxPrefs(): TranslationUxPrefs {
  if (!isBrowser()) return DEFAULT_TRANSLATION_UX_PREFS;
  try {
    const raw = window.localStorage.getItem(TRANSLATION_UX_PREFS_KEY);
    if (raw === cachedRaw) return cachedPrefs;
    cachedRaw = raw;
    cachedPrefs = raw ? normalizeTranslationUxPrefs(JSON.parse(raw)) : DEFAULT_TRANSLATION_UX_PREFS;
    return cachedPrefs;
  } catch {
    cachedRaw = null;
    cachedPrefs = DEFAULT_TRANSLATION_UX_PREFS;
    return cachedPrefs;
  }
}

export function writeTranslationUxPrefs(
  patch: Partial<TranslationUxPrefs>,
): TranslationUxPrefs {
  const next = normalizeTranslationUxPrefs({
    ...readTranslationUxPrefs(),
    ...patch,
  });
  if (isBrowser()) {
    window.localStorage.setItem(TRANSLATION_UX_PREFS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("mt:translation-ux-change"));
  }
  return next;
}

export function subscribeTranslationUxPrefs(callback: () => void): () => void {
  if (!isBrowser()) return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener("mt:translation-ux-change", handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener("mt:translation-ux-change", handler);
  };
}
