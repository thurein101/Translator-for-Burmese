import {
  AUTO_LANGUAGE,
  type LanguageCode,
  type SourceLanguageCode,
} from "@/lib/translation/language-registry";
import {
  sourceLanguageSchema,
  targetLanguageSchema,
} from "@/lib/validation/translation";

export const WORKSPACE_LANGUAGES_KEY = "mt_workspace_languages_v1";
export const WORKSPACE_LANGUAGES_EVENT = "mt:workspace-languages-change";

export type WorkspaceLanguages = {
  sourceLanguage: SourceLanguageCode;
  targetLanguage: LanguageCode;
};

let cachedRaw: string | null | undefined;
let cachedSelection: WorkspaceLanguages | null = null;

function normalize(value: unknown): WorkspaceLanguages | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<Record<keyof WorkspaceLanguages, unknown>>;
  const source = sourceLanguageSchema.safeParse(v.sourceLanguage);
  const target = targetLanguageSchema.safeParse(v.targetLanguage);
  if (!source.success || !target.success) return null;
  if (source.data !== AUTO_LANGUAGE && source.data === target.data) return null;
  return { sourceLanguage: source.data, targetLanguage: target.data };
}

/** Returns the active workspace language selection, independent of Settings defaults. */
export function readWorkspaceLanguages(): WorkspaceLanguages | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_LANGUAGES_KEY);
    if (raw === cachedRaw) return cachedSelection;
    cachedRaw = raw;
    cachedSelection = raw ? normalize(JSON.parse(raw)) : null;
    return cachedSelection;
  } catch {
    cachedRaw = null;
    cachedSelection = null;
    return null;
  }
}

export function writeWorkspaceLanguages(next: WorkspaceLanguages): void {
  if (typeof window === "undefined") return;
  const selection = normalize(next);
  if (!selection) return;
  const raw = JSON.stringify(selection);
  try {
    if (window.localStorage.getItem(WORKSPACE_LANGUAGES_KEY) === raw) return;
    window.localStorage.setItem(WORKSPACE_LANGUAGES_KEY, raw);
  } catch {
    // Ignore storage errors; the in-memory active selection still applies.
  }
  cachedRaw = raw;
  cachedSelection = selection;
  window.dispatchEvent(new Event(WORKSPACE_LANGUAGES_EVENT));
}

export function subscribeWorkspaceLanguages(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(WORKSPACE_LANGUAGES_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(WORKSPACE_LANGUAGES_EVENT, handler);
  };
}
