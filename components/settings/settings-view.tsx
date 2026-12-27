"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTheme } from "next-themes";
import { Check, Languages, Palette, SlidersHorizontal } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale } from "@/components/providers/locale-provider";
import { apiFetch, swrFetcher } from "@/components/shared/api-client";
import { getErrorMessage } from "@/components/shared/error-banner";
import { LanguageSelect, type PublicLanguage } from "@/components/shared/language-select";
import { MotionSection } from "@/components/shared/motion";
import { useTranslationUxPrefs } from "@/components/shared/use-translation-ux-prefs";
import { useSession } from "@/lib/auth-client";
import type { Locale } from "@/lib/i18n";
import {
  AUTO_LANGUAGE,
  type LanguageCode,
  type SourceLanguageCode,
} from "@/lib/translation/language-registry";
import {
  readWorkspaceLanguages,
  resolveLanguagePair,
  subscribeWorkspaceLanguages,
  writeWorkspaceLanguages,
} from "@/lib/translation/workspace-languages";
import { createSettingsFormSchema } from "@/lib/validation/client-schemas";
import {
  sourceLanguageSchema,
  targetLanguageSchema,
} from "@/lib/validation/translation";
import { cn } from "@/lib/utils";

type SettingsFormValues = {
  defaultSourceLanguage: SourceLanguageCode;
  defaultTargetLanguage: LanguageCode;
  themePreference: "light" | "dark" | "system";
};

type ServerPreferences = SettingsFormValues & { interfaceLanguage: Locale };

const GUEST_PREFS_KEY = "mt_guest_prefs_v1";
const AUTO_DELAYS = [700, 800, 900, 1000] as const;
const MIN_CHARS_OPTIONS = [2, 3, 5, 10] as const;

function readGuestPrefs(): SettingsFormValues {
  if (typeof window === "undefined") {
    return {
      defaultSourceLanguage: AUTO_LANGUAGE,
      defaultTargetLanguage: "my",
      themePreference: "system",
    };
  }
  try {
    const raw = window.localStorage.getItem(GUEST_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SettingsFormValues>;
      return {
        defaultSourceLanguage: sourceLanguageSchema.safeParse(parsed.defaultSourceLanguage)
          .success
          ? (parsed.defaultSourceLanguage as SourceLanguageCode)
          : AUTO_LANGUAGE,
        defaultTargetLanguage: targetLanguageSchema.safeParse(parsed.defaultTargetLanguage)
          .success
          ? (parsed.defaultTargetLanguage as LanguageCode)
          : "my",
        themePreference:
          parsed.themePreference === "light" ||
          parsed.themePreference === "dark" ||
          parsed.themePreference === "system"
            ? parsed.themePreference
            : "system",
      };
    }
  } catch {
    // Fall through to defaults.
  }
  return {
    defaultSourceLanguage: AUTO_LANGUAGE,
    defaultTargetLanguage: "my",
    themePreference: "system",
  };
}

function SettingRow({
  title,
  description,
  controlId,
  titleId,
  children,
  className,
}: {
  title: string;
  description?: string;
  controlId?: string;
  titleId?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="space-y-1">
        {controlId ? (
          <label htmlFor={controlId} className="text-sm font-medium text-foreground">
            {title}
          </label>
        ) : (
          <p id={titleId} className="text-sm font-medium text-foreground">
            {title}
          </p>
        )}
        {description ? (
          <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function SegmentedControl<T extends string>({
  label,
  labelledBy,
  value,
  options,
  onChange,
}: {
  label: string;
  labelledBy?: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className="inline-flex w-full max-w-xs items-center gap-0.5 rounded-lg border border-border bg-muted/60 p-1 shadow-[var(--shadow-control)] sm:w-fit"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={cn(
            "h-8 flex-1 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-200 ease-out outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.98] motion-reduce:transform-none sm:flex-none",
            value === option.value
              ? "bg-card text-foreground shadow-[var(--shadow-control)]"
              : "text-muted-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const selectClasses =
  "h-9 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-[var(--shadow-control)] outline-none transition-[border-color,box-shadow] duration-200 hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function SettingsView({ languages }: { languages: readonly PublicLanguage[] }) {
  const { locale, setLocale, t } = useLocale();
  const { data: session, isPending: sessionLoading } = useSession();
  const { prefs: uxPrefs, update: updateUxPrefs } = useTranslationUxPrefs();
  const { theme, setTheme } = useTheme();
  const isAuthenticated = Boolean(session?.user);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const activeWorkspaceLanguages = useSyncExternalStore(
    subscribeWorkspaceLanguages,
    readWorkspaceLanguages,
    () => null,
  );
  const [feedbackTick, setFeedbackTick] = useState(0);
  const appliedPrefsRef = useRef<string | null>(null);
  const activeTheme: SettingsFormValues["themePreference"] =
    theme === "light" || theme === "dark" ? theme : "system";

  const { data: serverPrefs, isLoading: prefsLoading } = useSWR<ServerPreferences>(
    isAuthenticated ? "/api/preferences" : null,
    swrFetcher<ServerPreferences>,
  );

  const formSchema = useMemo(() => createSettingsFormSchema(t), [t]);

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: readGuestPrefs(),
  });

  // Apply stored default languages once when preferences become available.
  // Do not re-apply on theme changes (setTheme identity changes with theme).
  useEffect(() => {
    if (sessionLoading || (isAuthenticated && prefsLoading)) return;
    const sourceKey = isAuthenticated
      ? `user:${serverPrefs ? "loaded" : "empty"}`
      : "guest";
    if (appliedPrefsRef.current === sourceKey) return;
    appliedPrefsRef.current = sourceKey;
    const defaults = isAuthenticated
      ? (serverPrefs ?? readGuestPrefs())
      : readGuestPrefs();
    const workspace = readWorkspaceLanguages();
    const values = workspace
      ? {
          ...defaults,
          defaultSourceLanguage: workspace.sourceLanguage,
          defaultTargetLanguage: workspace.targetLanguage,
        }
      : defaults;
    form.reset(values);
    if (!workspace) {
      writeWorkspaceLanguages({
        sourceLanguage: defaults.defaultSourceLanguage,
        targetLanguage: defaults.defaultTargetLanguage,
      });
    }
    if (isAuthenticated && serverPrefs) {
      setTheme(serverPrefs.themePreference);
    }
  }, [isAuthenticated, sessionLoading, prefsLoading, serverPrefs, form, setTheme]);

  // Keep Settings in sync when Home (or another tab) changes the shared language pair.
  useEffect(() => {
    if (!activeWorkspaceLanguages) return;
    if (form.formState.isSubmitting) return;
    const currentSource = form.getValues("defaultSourceLanguage");
    const currentTarget = form.getValues("defaultTargetLanguage");
    if (
      currentSource === activeWorkspaceLanguages.sourceLanguage &&
      currentTarget === activeWorkspaceLanguages.targetLanguage
    ) {
      return;
    }
    form.setValue("defaultSourceLanguage", activeWorkspaceLanguages.sourceLanguage, {
      shouldDirty: false,
      shouldValidate: true,
    });
    form.setValue("defaultTargetLanguage", activeWorkspaceLanguages.targetLanguage, {
      shouldDirty: false,
      shouldValidate: true,
    });
  }, [activeWorkspaceLanguages, form]);

  useEffect(() => {
    if (feedbackTick === 0) return;
    const timer = window.setTimeout(() => setFeedbackTick(0), 2500);
    return () => window.clearTimeout(timer);
  }, [feedbackTick]);

  const watched = useWatch({ control: form.control });
  const values: SettingsFormValues = { ...form.getValues(), ...watched };

  async function onSubmit(input: SettingsFormValues) {
    const resolved = resolveLanguagePair(
      {
        sourceLanguage: input.defaultSourceLanguage,
        targetLanguage: input.defaultTargetLanguage,
      },
      "both",
    );
    const payload: SettingsFormValues = {
      ...input,
      ...resolved,
      themePreference: activeTheme,
    };
    try {
      setTheme(payload.themePreference);
      if (isAuthenticated) {
        await apiFetch("/api/preferences", {
          method: "PUT",
          body: JSON.stringify({ ...payload, interfaceLanguage: locale }),
        });
      } else {
        window.localStorage.setItem(GUEST_PREFS_KEY, JSON.stringify(payload));
      }
      writeWorkspaceLanguages({
        sourceLanguage: payload.defaultSourceLanguage,
        targetLanguage: payload.defaultTargetLanguage,
      });
      form.reset(payload);
      toast.success(t.common.saved);
    } catch (error) {
      toast.error(getErrorMessage(error, locale));
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <MotionSection className="flex flex-wrap items-end justify-between gap-2">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{t.pages.settingsTitle}</h1>
          <p className="text-sm text-muted-foreground">{t.pages.settingsDesc}</p>
        </div>
        {feedbackTick > 0 ? (
          <p
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
          >
            <Check className="size-3.5" aria-hidden="true" />
            {t.common.saved}
          </p>
        ) : null}
      </MotionSection>

      {sessionLoading || (isAuthenticated && prefsLoading) ? (
        <Skeleton className="h-80 w-full rounded-xl" />
      ) : (
        <div className="space-y-5">
          <MotionSection delay={0.04}>
            <Card>
              <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-2 text-base">
                  <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden="true" />
                  {t.settings.general}
                </CardTitle>
                <p className="text-xs text-muted-foreground">{t.settings.generalDesc}</p>
              </CardHeader>
              <CardContent className="space-y-5">
                <SettingRow
                  title={t.settings.appLanguage}
                  description={`${t.settings.appLanguageDesc} ${t.settings.languageHelp}`}
                  titleId="app-language-title"
                >
                  <SegmentedControl<Locale>
                    label={t.settings.appLanguage}
                    labelledBy="app-language-title"
                    value={locale}
                    options={[
                      { value: "en", label: t.nav.languageEn },
                      { value: "my", label: t.nav.languageMy },
                    ]}
                    onChange={(next) => {
                      setLocale(next);
                      setFeedbackTick((n) => n + 1);
                    }}
                  />
                </SettingRow>

                <SettingRow
                  title={t.settings.defaultMode}
                  description={t.settings.defaultModeDesc}
                  titleId="default-mode-title"
                  className="border-t pt-5"
                >
                  <SegmentedControl<"manual" | "auto">
                    label={t.settings.defaultMode}
                    labelledBy="default-mode-title"
                    value={uxPrefs.mode}
                    options={[
                      { value: "manual", label: t.workspace.modeManual },
                      { value: "auto", label: t.workspace.modeAuto },
                    ]}
                    onChange={(next) => {
                      updateUxPrefs({ mode: next });
                      setFeedbackTick((n) => n + 1);
                    }}
                  />
                </SettingRow>
              </CardContent>
            </Card>
          </MotionSection>

          <MotionSection delay={0.08}>
            <Card>
              <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Languages className="size-4 text-muted-foreground" aria-hidden="true" />
                  {t.settings.translationPreferences}
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {t.settings.translationPreferencesDesc}
                </p>
              </CardHeader>
              <CardContent className="space-y-5">
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                  <SettingRow
                    title={t.settings.defaultLanguages}
                    description={t.settings.defaultLanguagesDesc}
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <LanguageSelect
                        id="default-source-language"
                        label={t.workspace.sourceLabel}
                        value={values.defaultSourceLanguage}
                        onChange={(value) => {
                          const next = resolveLanguagePair(
                            {
                              sourceLanguage: value as SourceLanguageCode,
                              targetLanguage: values.defaultTargetLanguage,
                            },
                            "source",
                          );
                          form.setValue("defaultSourceLanguage", next.sourceLanguage, {
                            shouldDirty: true,
                            shouldValidate: true,
                          });
                          form.setValue("defaultTargetLanguage", next.targetLanguage, {
                            shouldDirty: true,
                            shouldValidate: true,
                          });
                          writeWorkspaceLanguages({
                            sourceLanguage: next.sourceLanguage,
                            targetLanguage: next.targetLanguage,
                          });
                        }}
                        languages={languages}
                        allowAuto
                      />
                      <LanguageSelect
                        id="default-target-language"
                        label={t.workspace.targetLabel}
                        value={values.defaultTargetLanguage}
                        onChange={(value) => {
                          const next = resolveLanguagePair(
                            {
                              sourceLanguage: values.defaultSourceLanguage,
                              targetLanguage: value as LanguageCode,
                            },
                            "target",
                          );
                          form.setValue("defaultSourceLanguage", next.sourceLanguage, {
                            shouldDirty: true,
                            shouldValidate: true,
                          });
                          form.setValue("defaultTargetLanguage", next.targetLanguage, {
                            shouldDirty: true,
                            shouldValidate: true,
                          });
                          writeWorkspaceLanguages({
                            sourceLanguage: next.sourceLanguage,
                            targetLanguage: next.targetLanguage,
                          });
                        }}
                        languages={languages}
                      />
                    </div>
                    {form.formState.errors.defaultSourceLanguage ? (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.defaultSourceLanguage.message}
                      </p>
                    ) : null}
                    {form.formState.errors.defaultTargetLanguage ? (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.defaultTargetLanguage.message}
                      </p>
                    ) : null}
                  </SettingRow>

                  <SettingRow
                    title={t.settings.autoDelay}
                    description={t.settings.autoDelayDesc}
                    controlId="auto-delay"
                    className="border-t pt-5"
                  >
                    <select
                      id="auto-delay"
                      value={uxPrefs.autoDelayMs}
                      onChange={(event) => {
                        updateUxPrefs({
                          autoDelayMs: Number(event.target.value) as (typeof AUTO_DELAYS)[number],
                        });
                        setFeedbackTick((n) => n + 1);
                      }}
                      className={cn(selectClasses, "sm:max-w-xs")}
                    >
                      {AUTO_DELAYS.map((delay) => (
                        <option key={delay} value={delay}>
                          {delay}ms
                        </option>
                      ))}
                    </select>
                  </SettingRow>

                  <SettingRow
                    title={t.settings.minChars}
                    description={t.settings.minCharsDesc}
                    controlId="min-chars"
                    className="border-t pt-5"
                  >
                    <select
                      id="min-chars"
                      value={uxPrefs.minChars}
                      onChange={(event) => {
                        updateUxPrefs({ minChars: Number(event.target.value) });
                        setFeedbackTick((n) => n + 1);
                      }}
                      className={cn(selectClasses, "sm:max-w-xs")}
                    >
                      {MIN_CHARS_OPTIONS.map((count) => (
                        <option key={count} value={count}>
                          {count} {t.settings.charsUnit}
                        </option>
                      ))}
                    </select>
                  </SettingRow>

                  <SettingRow
                    title={t.settings.autoVoicePlayback}
                    description={t.settings.autoVoicePlaybackDesc}
                    titleId="auto-voice-playback-title"
                    className="border-t pt-5"
                  >
                    <button
                      id="auto-voice-playback"
                      type="button"
                      role="switch"
                      aria-checked={uxPrefs.autoVoicePlayback}
                      aria-labelledby="auto-voice-playback-title"
                      onClick={() => {
                        updateUxPrefs({ autoVoicePlayback: !uxPrefs.autoVoicePlayback });
                        setFeedbackTick((n) => n + 1);
                      }}
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-border transition-colors duration-200 ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                        uxPrefs.autoVoicePlayback ? "bg-primary" : "bg-muted",
                      )}
                    >
                      <span
                        className={cn(
                          "size-4 rounded-full shadow-[var(--shadow-control)] transition-transform duration-200 ease-out",
                          uxPrefs.autoVoicePlayback
                            ? "translate-x-6 bg-primary-foreground"
                            : "translate-x-1 bg-foreground/80",
                        )}
                      />
                    </button>
                  </SettingRow>

                  <div className="flex justify-end border-t pt-5">
                    <Button type="submit" disabled={form.formState.isSubmitting}>
                      {t.common.save}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </MotionSection>

          <MotionSection delay={0.12}>
            <Card>
              <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Palette className="size-4 text-muted-foreground" aria-hidden="true" />
                  {t.settings.appearance}
                </CardTitle>
                <p className="text-xs text-muted-foreground">{t.settings.appearanceDesc}</p>
              </CardHeader>
              <CardContent>
                <SettingRow
                  title={t.common.theme}
                  controlId="theme-preference"
                >
                  <select
                    id="theme-preference"
                    value={mounted ? activeTheme : "system"}
                    onChange={(event) => {
                      const next = event.target.value as SettingsFormValues["themePreference"];
                      setTheme(next);
                      form.setValue("themePreference", next);
                      if (!isAuthenticated) {
                        const current = readGuestPrefs();
                        window.localStorage.setItem(
                          GUEST_PREFS_KEY,
                          JSON.stringify({ ...current, themePreference: next }),
                        );
                      }
                      setFeedbackTick((n) => n + 1);
                    }}
                    className={cn(selectClasses, "sm:max-w-xs")}
                  >
                    <option value="system">{t.common.system}</option>
                    <option value="light">{t.common.light}</option>
                    <option value="dark">{t.common.dark}</option>
                  </select>
                </SettingRow>
              </CardContent>
            </Card>
          </MotionSection>
        </div>
      )}
    </div>
  );
}
