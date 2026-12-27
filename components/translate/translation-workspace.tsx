"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import useSWR, { useSWRConfig } from "swr";
import { ArrowLeftRight, Loader2, Megaphone, Star } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useLocale } from "@/components/providers/locale-provider";
import {
  ApiClientError,
  apiFetch,
  safeMessageForCode,
  swrFetcher,
} from "@/components/shared/api-client";
import { CopyButton } from "@/components/shared/copy-button";
import { ErrorBanner, getErrorMessage } from "@/components/shared/error-banner";
import { buildLanguageNameMap } from "@/components/shared/language-name-map";
import {
  LanguageSelect,
  type PublicLanguage,
} from "@/components/shared/language-select";
import { MotionReveal, MotionSection } from "@/components/shared/motion";
import { SpeakButton } from "@/components/shared/speak-button";
import { useTranslationUxPrefs } from "@/components/shared/use-translation-ux-prefs";
import { VoiceInputButton } from "@/components/translate/voice-input-button";
import { addGuestHistoryEntry } from "@/lib/api/guest-history";
import { useSession } from "@/lib/auth-client";
import {
  AUTO_LANGUAGE,
  isLanguageCode,
  type LanguageCode,
  type SourceLanguageCode,
} from "@/lib/translation/language-registry";
import {
  DEFAULT_WORKSPACE_LANGUAGES,
  readWorkspaceLanguages,
  resolveLanguagePair,
  subscribeWorkspaceLanguages,
  writeWorkspaceLanguages,
  type WorkspaceLanguages,
} from "@/lib/translation/workspace-languages";
import {
  createTranslationFormSchema,
} from "@/lib/validation/client-schemas";
import {
  sourceLanguageSchema,
  targetLanguageSchema,
  TRANSLATION_MAX_CHARS,
  translationRecordSchema,
} from "@/lib/validation/translation";
import { cn } from "@/lib/utils";
import {
  resolveSpeechSynthesisVoice,
  speakText,
  stopSpeaking,
} from "@/lib/voice/browser-speech-synthesis";

type TranslationResponse = z.infer<typeof translationRecordSchema> & {
  savedTranslationId: string | null;
};

type PreferencesResponse = {
  defaultSourceLanguage: SourceLanguageCode;
  defaultTargetLanguage: LanguageCode;
};

const GUEST_PREFS_KEY = "mt_guest_prefs_v1";

function translationKey(
  values: { sourceText: string; sourceLanguage: string; targetLanguage: string },
): string {
  return `${values.sourceText}\u0000${values.sourceLanguage}\u0000${values.targetLanguage}`;
}

function readGuestPrefs(): PreferencesResponse {
  if (typeof window === "undefined") {
    return { defaultSourceLanguage: AUTO_LANGUAGE, defaultTargetLanguage: "my" };
  }
  try {
    const raw = window.localStorage.getItem(GUEST_PREFS_KEY);
    if (!raw) return { defaultSourceLanguage: AUTO_LANGUAGE, defaultTargetLanguage: "my" };
    const parsed = JSON.parse(raw) as Partial<PreferencesResponse>;
    return {
      defaultSourceLanguage: sourceLanguageSchema.safeParse(parsed.defaultSourceLanguage).success
        ? (parsed.defaultSourceLanguage as SourceLanguageCode)
        : AUTO_LANGUAGE,
      defaultTargetLanguage: targetLanguageSchema.safeParse(parsed.defaultTargetLanguage).success
        ? (parsed.defaultTargetLanguage as LanguageCode)
        : "my",
    };
  } catch {
    return { defaultSourceLanguage: AUTO_LANGUAGE, defaultTargetLanguage: "my" };
  }
}

export function TranslationWorkspace({ languages }: { languages: readonly PublicLanguage[] }) {
  const { locale, t } = useLocale();
  const { data: session, isPending: sessionLoading } = useSession();
  const { mutate } = useSWRConfig();
  const { prefs, update: updateUxPrefs } = useTranslationUxPrefs();
  const isAuthenticated = Boolean(session?.user);

  const formSchema = useMemo(() => createTranslationFormSchema(t), [t]);

  const { data: preferences } = useSWR<PreferencesResponse>(
    isAuthenticated ? "/api/preferences" : null,
    swrFetcher,
  );

  const [result, setResult] = useState<TranslationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [favoriting, setFavoriting] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [lastResultKey, setLastResultKey] = useState<string | null>(null);

  const inFlightRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const lastAutoKeyRef = useRef<string | null>(null);
  const speechSeqRef = useRef(0);
  const autoSpeechActiveRef = useRef(false);
  const lastSpokenKeyRef = useRef<string | null>(null);
  const prefsRef = useRef(prefs);

  const cancelAutoSpeech = useCallback(() => {
    speechSeqRef.current += 1;
    if (autoSpeechActiveRef.current) {
      stopSpeaking();
      autoSpeechActiveRef.current = false;
    }
  }, []);

  const workspaceLanguages = useSyncExternalStore(
    subscribeWorkspaceLanguages,
    readWorkspaceLanguages,
    () => null,
  );
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const initializedLanguagesRef = useRef(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      sourceText: "",
      sourceLanguage: DEFAULT_WORKSPACE_LANGUAGES.sourceLanguage,
      targetLanguage: DEFAULT_WORKSPACE_LANGUAGES.targetLanguage,
    },
  });

  const sourceText = useWatch({ control: form.control, name: "sourceText" });
  const sourceLanguage = useWatch({ control: form.control, name: "sourceLanguage" });
  const targetLanguage = useWatch({ control: form.control, name: "targetLanguage" });
  const currentKey = translationKey({
    sourceText: sourceText ?? "",
    sourceLanguage,
    targetLanguage,
  });
  const currentKeyRef = useRef(currentKey);

  useEffect(() => {
    prefsRef.current = prefs;
    currentKeyRef.current = currentKey;
  }, [prefs, currentKey]);

  // Keep Home in sync with the shared workspace language pair (Settings/Home/other tabs).
  useEffect(() => {
    if (!workspaceLanguages) return;
    initializedLanguagesRef.current = true;
    const currentSource = form.getValues("sourceLanguage");
    const currentTarget = form.getValues("targetLanguage");
    if (
      currentSource === workspaceLanguages.sourceLanguage &&
      currentTarget === workspaceLanguages.targetLanguage
    ) {
      return;
    }
    form.setValue("sourceLanguage", workspaceLanguages.sourceLanguage, { shouldValidate: true });
    form.setValue("targetLanguage", workspaceLanguages.targetLanguage, { shouldValidate: true });
  }, [workspaceLanguages, form]);

  useEffect(() => {
    if (!mounted || initializedLanguagesRef.current) return;
    if (sessionLoading) return;
    if (isAuthenticated && !preferences) return;

    const stored = readWorkspaceLanguages();
    if (stored) {
      initializedLanguagesRef.current = true;
      form.setValue("sourceLanguage", stored.sourceLanguage, { shouldValidate: true });
      form.setValue("targetLanguage", stored.targetLanguage, { shouldValidate: true });
      return;
    }

    const defaults = isAuthenticated
      ? preferences ?? {
          defaultSourceLanguage: DEFAULT_WORKSPACE_LANGUAGES.sourceLanguage,
          defaultTargetLanguage: DEFAULT_WORKSPACE_LANGUAGES.targetLanguage,
        }
      : readGuestPrefs();
    const next = resolveLanguagePair({
      sourceLanguage: defaults.defaultSourceLanguage,
      targetLanguage: defaults.defaultTargetLanguage,
    });
    initializedLanguagesRef.current = true;
    form.setValue("sourceLanguage", next.sourceLanguage, { shouldValidate: true });
    form.setValue("targetLanguage", next.targetLanguage, { shouldValidate: true });
    writeWorkspaceLanguages(next);
  }, [mounted, sessionLoading, isAuthenticated, preferences, form]);

  useEffect(() => {
    const raw = window.sessionStorage.getItem("mt:use-translation");
    if (!raw) return;
    window.sessionStorage.removeItem("mt:use-translation");
    try {
      const detail = JSON.parse(raw) as {
        sourceText: string;
        sourceLanguage: string;
        targetLanguage: string;
      };
      form.setValue("sourceText", detail.sourceText);
      form.setValue("sourceLanguage", detail.sourceLanguage as SourceLanguageCode);
      form.setValue("targetLanguage", detail.targetLanguage as LanguageCode);
      const source = sourceLanguageSchema.safeParse(detail.sourceLanguage);
      const target = targetLanguageSchema.safeParse(detail.targetLanguage);
      if (source.success && target.success) {
        const next = { sourceLanguage: source.data, targetLanguage: target.data };
        initializedLanguagesRef.current = true;
        writeWorkspaceLanguages(next);
      }
    } catch {
      // Ignore malformed pending detail.
    }
  }, [form]);

  const languageNames = useMemo(
    () => buildLanguageNameMap(languages, locale),
    [languages, locale],
  );

  const runTranslation = useCallback(
    async (
      values: z.infer<typeof formSchema>,
      resultKey?: string,
      isAuto = false,
    ) => {
      const seq = ++requestSeqRef.current;
      cancelAutoSpeech();
      inFlightRef.current?.abort();
      const controller = new AbortController();
      inFlightRef.current = controller;

      setSubmitting(true);
      setError(null);
      setResult(null);
      setLastResultKey(null);
      setIsFavorite(false);

      try {
        const data = await apiFetch<TranslationResponse>("/api/translate", {
          method: "POST",
          body: JSON.stringify({ ...values, inputType: "TEXT" }),
          signal: controller.signal,
        });
        if (seq !== requestSeqRef.current || controller.signal.aborted) return;
        setResult(data);
        setLastResultKey(resultKey ?? null);
        if (!isAuthenticated) {
          addGuestHistoryEntry(data);
          void mutate("/api/guest-history");
        } else {
          void mutate("/api/history");
        }

        if (
          isAuto &&
          resultKey &&
          resultKey !== lastSpokenKeyRef.current &&
          prefsRef.current.mode === "auto" &&
          prefsRef.current.autoVoicePlayback &&
          currentKeyRef.current === resultKey
        ) {
          lastSpokenKeyRef.current = resultKey;
          const speechSeq = speechSeqRef.current;
          const speechLanguage: LanguageCode = isLanguageCode(data.targetLanguage)
            ? data.targetLanguage
            : (values.targetLanguage as LanguageCode);

          void (async () => {
            const voice = await resolveSpeechSynthesisVoice(speechLanguage);
            if (
              speechSeq !== speechSeqRef.current ||
              seq !== requestSeqRef.current ||
              currentKeyRef.current !== resultKey ||
              !prefsRef.current.autoVoicePlayback ||
              prefsRef.current.mode !== "auto"
            ) {
              return;
            }
            if (!voice) {
              // Subtle, non-blocking feedback: unsupported voice is common (missing OS voice).
              toast(safeMessageForCode("TTS_UNSUPPORTED", locale));
              return;
            }
            try {
              autoSpeechActiveRef.current = true;
              const ok = await speakText(data.translatedText, speechLanguage, () => {
                autoSpeechActiveRef.current = false;
              });
              if (!ok) autoSpeechActiveRef.current = false;
            } catch {
              autoSpeechActiveRef.current = false;
              // Ignore playback errors; the translation result remains available.
            }
          })();
        }
      } catch (caught) {
        if (seq !== requestSeqRef.current || controller.signal.aborted) return;
        setError(getErrorMessage(caught, locale));
        if (caught instanceof ApiClientError && caught.fieldErrors) {
          for (const field of Object.keys(caught.fieldErrors)) {
            if (field === "sourceText") {
              form.setError("sourceText", { message: t.validation.invalidValue });
            } else if (field === "targetLanguage" || field === "sourceLanguage") {
              form.setError("targetLanguage", { message: t.validation.invalidValue });
            }
          }
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setSubmitting(false);
        }
      }
    },
    [cancelAutoSpeech, form, isAuthenticated, locale, mutate, t],
  );

  // Auto mode: debounce after typing and re-translate on language changes.
  useEffect(() => {
    if (prefs.mode !== "auto") return;
    const trimmed = (sourceText ?? "").trim();
    if (!trimmed || trimmed.length < prefs.minChars) return;

    const values = {
      sourceText: sourceText ?? "",
      sourceLanguage: sourceLanguage as SourceLanguageCode,
      targetLanguage: targetLanguage as LanguageCode,
    };
    if (!formSchema.safeParse(values).success) return;

    const key = translationKey(values);
    if (lastAutoKeyRef.current === key) return;

    const timer = window.setTimeout(() => {
      lastAutoKeyRef.current = key;
      void runTranslation(values, key, true);
    }, prefs.autoDelayMs);

    return () => window.clearTimeout(timer);
  }, [
    prefs.mode,
    prefs.autoDelayMs,
    prefs.minChars,
    sourceText,
    sourceLanguage,
    targetLanguage,
    formSchema,
    runTranslation,
  ]);

  // Stop auto speech as soon as the user changes input.
  useEffect(() => {
    cancelAutoSpeech();
  }, [sourceText, sourceLanguage, targetLanguage, cancelAutoSpeech]);

  useEffect(() => {
    if (prefs.mode !== "auto" || !prefs.autoVoicePlayback) {
      cancelAutoSpeech();
    }
  }, [prefs.mode, prefs.autoVoicePlayback, cancelAutoSpeech]);

  // Cancel stale in-flight requests and speech on unmount.
  useEffect(
    () => () => {
      inFlightRef.current?.abort();
      cancelAutoSpeech();
    },
    [cancelAutoSpeech],
  );

  function persistActiveLanguages(next: WorkspaceLanguages) {
    initializedLanguagesRef.current = true;
    writeWorkspaceLanguages(next);
  }

  function applyWorkspaceLanguages(next: WorkspaceLanguages) {
    form.setValue("sourceLanguage", next.sourceLanguage, { shouldValidate: true });
    form.setValue("targetLanguage", next.targetLanguage, { shouldValidate: true });
    persistActiveLanguages(next);
  }

  function handleSwap() {
    if (sourceLanguage === AUTO_LANGUAGE) return;
    cancelAutoSpeech();
    lastSpokenKeyRef.current = null;
    const next = resolveLanguagePair(
      {
        sourceLanguage: targetLanguage,
        targetLanguage: sourceLanguage as LanguageCode,
      },
      "both",
    );
    applyWorkspaceLanguages(next);
    setResult(null);
    setLastResultKey(null);
    setError(null);
  }

  async function onSubmit(values: z.infer<typeof formSchema>) {
    lastAutoKeyRef.current = translationKey(values);
    await runTranslation(values, lastAutoKeyRef.current);
  }

  async function handleFavorite() {
    if (!result) return;
    if (!isAuthenticated) {
      toast.success(t.empty.guestHint);
      return;
    }
    setFavoriting(true);
    try {
      await apiFetch("/api/favorites", {
        method: "POST",
        body: JSON.stringify({
          sourceText: result.sourceText,
          translatedText: result.translatedText,
          sourceLanguage: result.sourceLanguage,
          targetLanguage: result.targetLanguage,
          detectedLanguage: result.detectedLanguage,
          provider: result.provider,
          inputType: result.inputType,
        }),
      });
      setIsFavorite(true);
      void mutate("/api/favorites");
      toast.success(t.workspace.favorite);
    } catch (caught) {
      toast.error(getErrorMessage(caught, locale));
    } finally {
      setFavoriting(false);
    }
  }

  const trimmedLength = (sourceText ?? "").trim().length;
  const autoInputValid =
    trimmedLength >= prefs.minChars &&
    formSchema.safeParse({
      sourceText: sourceText ?? "",
      sourceLanguage,
      targetLanguage,
    }).success;
  const autoStatusText =
    prefs.mode !== "auto"
      ? ""
      : submitting
        ? t.workspace.autoTranslating
        : trimmedLength > 0 && trimmedLength < prefs.minChars
          ? t.workspace.autoNeedsMoreText
          : autoInputValid && lastResultKey === currentKey && result
            ? t.workspace.autoUpdated
            : autoInputValid && lastResultKey !== currentKey && !error
              ? t.workspace.autoWaiting
              : "";

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <MotionSection className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t.brand}</h1>
        <p className="text-sm text-muted-foreground">{t.tagline}</p>
      </MotionSection>

      <MotionSection delay={0.06}>
        <Card>
          <CardContent className="space-y-4 p-4 sm:p-6">
            <form
              onSubmit={(event) => {
                void form.handleSubmit(onSubmit)(event);
              }}
              className="space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t.workspace.modeLabel}
                </span>
                <div
                  role="group"
                  aria-label={t.workspace.modeLabel}
                  className="inline-flex shrink-0 items-center rounded-lg border border-border bg-muted/60 p-0.5 shadow-[var(--shadow-control)]"
                >
                  {(["manual", "auto"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        cancelAutoSpeech();
                        lastAutoKeyRef.current = null;
                        lastSpokenKeyRef.current = null;
                        updateUxPrefs({ mode });
                      }}
                      aria-pressed={prefs.mode === mode}
                      className={cn(
                        "inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-200 ease-out outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] motion-reduce:transform-none",
                        prefs.mode === mode
                          ? "bg-card text-foreground shadow-[var(--shadow-control)]"
                          : "text-muted-foreground",
                      )}
                    >
                      {mode === "auto" ? (
                        null
                      ) : null}
                      {mode === "manual"
                        ? t.workspace.modeManual
                        : t.workspace.modeAuto}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
                <LanguageSelect
                  id="source-language"
                  label={t.workspace.sourceLabel}
                  value={sourceLanguage}
                  onChange={(value) => {
                    const next = resolveLanguagePair(
                      {
                        sourceLanguage: value as SourceLanguageCode,
                        targetLanguage: targetLanguage as LanguageCode,
                      },
                      "source",
                    );
                    applyWorkspaceLanguages(next);
                  }}
                  languages={languages}
                  allowAuto
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={handleSwap}
                  disabled={sourceLanguage === AUTO_LANGUAGE}
                  aria-label={t.workspace.swap}
                  className="justify-self-center"
                >
                  <ArrowLeftRight className="size-4" />
                </Button>
                <LanguageSelect
                  id="target-language"
                  label={t.workspace.targetLabel}
                  value={targetLanguage}
                  onChange={(value) => {
                    const next = resolveLanguagePair(
                      {
                        sourceLanguage: sourceLanguage as SourceLanguageCode,
                        targetLanguage: value as LanguageCode,
                      },
                      "target",
                    );
                    applyWorkspaceLanguages(next);
                  }}
                  languages={languages}
                />
              </div>

              <div className="space-y-2">
                <Textarea
                  id="source-text"
                  aria-label={t.workspace.inputLabel}
                  placeholder={t.workspace.sourcePlaceholder}
                  value={sourceText}
                  onChange={(event) => form.setValue("sourceText", event.target.value)}
                  maxLength={TRANSLATION_MAX_CHARS}
                  rows={5}
                  className="min-h-32 resize-y text-base leading-relaxed"
                  aria-invalid={Boolean(form.formState.errors.sourceText)}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    {t.workspace.characters}: {sourceText?.length ?? 0}/{TRANSLATION_MAX_CHARS}
                  </span>
                  <VoiceInputButton
                    language={isLanguageCode(sourceLanguage) ? sourceLanguage : "my"}
                    onTranscript={(text) => {
                      form.setValue("sourceText", text, { shouldValidate: true });
                    }}
                    disabled={submitting}
                  />
                </div>
                {form.formState.errors.sourceText ? (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.sourceText.message}
                  </p>
                ) : null}
                {form.formState.errors.targetLanguage ? (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.targetLanguage.message}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" size="lg" disabled={submitting || !sourceText?.trim()}>
                  {submitting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Megaphone size={"4"} />
                  )}
                  {submitting
                    ? t.workspace.translating
                    : prefs.mode === "auto"
                      ? t.workspace.translateNow
                      : t.workspace.translate}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    inFlightRef.current?.abort();
                    requestSeqRef.current += 1;
                    cancelAutoSpeech();
                    lastAutoKeyRef.current = null;
                    lastSpokenKeyRef.current = null;
                    form.setValue("sourceText", "");
                    form.clearErrors();
                    setResult(null);
                    setLastResultKey(null);
                    setError(null);
                  }}
                  disabled={submitting || !sourceText}
                >
                  {t.workspace.clear}
                </Button>
              </div>

              {autoStatusText ? (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-xs text-muted-foreground"
                >
                  {autoStatusText}
                </p>
              ) : null}
            </form>

            <ErrorBanner message={error} />

            <div className="rounded-xl border bg-muted/35 p-4 shadow-[inset_0_1px_2px_oklch(0.2_0_0/0.03)] dark:shadow-[inset_0_1px_2px_oklch(0_0_0/0.2)]">
              <div className="mb-2 flex min-h-7 flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {result?.detectedLanguage
                    ? `${t.workspace.detected}: ${languageNames[result.detectedLanguage] ?? result.detectedLanguage}`
                    : t.workspace.resultPlaceholder}
                </span>
                {result ? (
                  <div className="flex items-center gap-1">
                    <CopyButton text={result.translatedText} />
                    <SpeakButton text={result.translatedText} language={result.targetLanguage} />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={favoriting || isFavorite}
                      onClick={handleFavorite}
                    >
                      <Star className={`size-4 ${isFavorite ? "fill-current" : ""}`} />
                      <span className="sr-only">
                        {isFavorite ? t.workspace.unfavorite : t.workspace.favorite}
                      </span>
                    </Button>
                  </div>
                ) : null}
              </div>
              <MotionReveal show={Boolean(result)}>
                <p
                  aria-label={t.workspace.outputLabel}
                  className="min-h-24 whitespace-pre-wrap break-words text-base font-medium leading-relaxed"
                >
                  {result?.translatedText ?? ""}
                </p>
              </MotionReveal>
              {!result ? (
                <p className="min-h-24 leading-relaxed" aria-hidden="true" />
              ) : null}
            </div>
          </CardContent>
        </Card>
      </MotionSection>
    </div>
  );
}
