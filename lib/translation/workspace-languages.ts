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

export const WORKSPACE_LANGUAGES_EVENT = "mt:workspace-languages-change";

export type WorkspaceLanguages = {
  sourceLanguage: SourceLanguageCode;
  targetLanguage: LanguageCode;
};

export const DEFAULT_WORKSPACE_LANGUAGES: WorkspaceLanguages = {
  sourceLanguage: AUTO_LANGUAGE,
  targetLanguage: "my",
};

// In-memory active session selection only (survives client-side navigation,
// resets on browser refresh/new session). Persistent defaults live in Settings.
let activeSelection: WorkspaceLanguages | null = null;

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

function notifyWorkspaceLanguagesChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(WORKSPACE_LANGUAGES_EVENT));
}

/** Returns the active (session-only) translation language selection. */
export function readWorkspaceLanguages(): WorkspaceLanguages | null {
  return activeSelection;
}

/** Sets the active (session-only) translation language selection. */
export function writeWorkspaceLanguages(next: WorkspaceLanguages): void {
  const selection = resolveLanguagePair(next, "both");
  if (
    activeSelection &&
    activeSelection.sourceLanguage === selection.sourceLanguage &&
    activeSelection.targetLanguage === selection.targetLanguage
  ) {
    return;
  }
  activeSelection = selection;
  notifyWorkspaceLanguagesChange();
}

/**
 * Initialize active languages once per app session from persistent Settings defaults.
 * No-op after initialization (survives client-side navigation/remounts).
 */
export function initializeWorkspaceLanguagesFromDefaults(
  defaults: WorkspaceLanguages,
): WorkspaceLanguages {
  if (activeSelection) return activeSelection;
  activeSelection = resolveLanguagePair(defaults, "both");
  notifyWorkspaceLanguagesChange();
  return activeSelection;
}

export function hasInitializedWorkspaceLanguages(): boolean {
  return activeSelection !== null;
}

export function subscribeWorkspaceLanguages(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(WORKSPACE_LANGUAGES_EVENT, callback);
  return () => {
    window.removeEventListener(WORKSPACE_LANGUAGES_EVENT, callback);
  };
}
