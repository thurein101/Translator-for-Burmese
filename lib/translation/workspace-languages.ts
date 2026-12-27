import {
  AUTO_LANGUAGE,
  LANGUAGE_CODES,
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

export const DEFAULT_WORKSPACE_LANGUAGES: WorkspaceLanguages = {
  sourceLanguage: AUTO_LANGUAGE,
  targetLanguage: "my",
};

let cachedRaw: string | null | undefined;
let cachedSelection: WorkspaceLanguages | null = null;

function pickAlternativeTarget(source: LanguageCode): LanguageCode {
  if (source !== "en") return "en";
  return LANGUAGE_CODES.find((code) => code !== source) ?? "my";
}

function pickAlternativeSource(target: LanguageCode): LanguageCode {
  if (target !== "en") return "en";
  return LANGUAGE_CODES.find((code) => code !== target) ?? "my";
}

/**
 * Resolve a language pair so source and target are never identical.
 * `changed` indicates which side the user just changed; the other side is adjusted.
 */
export function resolveLanguagePair(
  next: WorkspaceLanguages,
  changed: "source" | "target" | "both" = "both",
): WorkspaceLanguages {
  const source = sourceLanguageSchema.safeParse(next.sourceLanguage).success
    ? next.sourceLanguage
    : DEFAULT_WORKSPACE_LANGUAGES.sourceLanguage;
  const target = targetLanguageSchema.safeParse(next.targetLanguage).success
    ? next.targetLanguage
    : DEFAULT_WORKSPACE_LANGUAGES.targetLanguage;

  if (source !== AUTO_LANGUAGE && source === target) {
    if (changed === "source") {
      return { sourceLanguage: source, targetLanguage: pickAlternativeTarget(source) };
    }
    if (changed === "target") {
      return { sourceLanguage: pickAlternativeSource(target), targetLanguage: target };
    }
    return { sourceLanguage: source, targetLanguage: pickAlternativeTarget(source) };
  }

  return { sourceLanguage: source, targetLanguage: target };
}

function normalize(value: unknown): WorkspaceLanguages | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<Record<keyof WorkspaceLanguages, unknown>>;
  const source = sourceLanguageSchema.safeParse(v.sourceLanguage);
  const target = targetLanguageSchema.safeParse(v.targetLanguage);
  if (!source.success || !target.success) return null;
  return resolveLanguagePair(
    { sourceLanguage: source.data, targetLanguage: target.data },
    "both",
  );
}

/** Returns the active/shared translation language selection. */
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
