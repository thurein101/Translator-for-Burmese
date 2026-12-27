"use client";

import { AlertCircle } from "lucide-react";
import { ApiClientError } from "@/components/shared/api-client";
import { DEFAULT_LOCALE, getErrorMessageForLocale, type Locale } from "@/lib/i18n";

export function ErrorBanner({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

/** Localizes known error codes before showing any message to the user. */
export function getErrorMessage(
  error: unknown,
  locale: Locale = DEFAULT_LOCALE,
  fallback?: string,
): string {
  if (error instanceof ApiClientError) {
    return getErrorMessageForLocale(locale, error.code);
  }
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return getErrorMessageForLocale(locale, error.code);
  }
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return fallback ?? getErrorMessageForLocale(locale, "INTERNAL_ERROR");
}
