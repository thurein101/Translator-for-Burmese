import { AppError, ErrorCodes, type ErrorCodeKey } from "@/lib/error_code";

export type TranslationErrorKind =
  | "NOT_CONFIGURED"
  | "AUTH"
  | "UNAVAILABLE"
  | "TIMEOUT"
  | "UNSUPPORTED_LANGUAGE"
  | "RATE_LIMITED"
  | "INVALID_REQUEST";

export class TranslationProviderError extends Error {
  public readonly kind: TranslationErrorKind;
  public readonly upstreamStatus?: number;

  constructor(kind: TranslationErrorKind, technicalMessage: string, upstreamStatus?: number) {
    super(technicalMessage);
    this.name = "TranslationProviderError";
    this.kind = kind;
    this.upstreamStatus = upstreamStatus;
  }
}

const KIND_TO_ERROR: Record<TranslationErrorKind, ErrorCodeKey> = {
  NOT_CONFIGURED: "PROVIDER_NOT_CONFIGURED",
  AUTH: "PROVIDER_AUTH",
  UNAVAILABLE: "PROVIDER_UNAVAILABLE",
  TIMEOUT: "PROVIDER_TIMEOUT",
  UNSUPPORTED_LANGUAGE: "UNSUPPORTED_LANGUAGE",
  RATE_LIMITED: "RATE_LIMITED",
  INVALID_REQUEST: "VALIDATION_ERROR",
};

/**
 * Converts provider failures into safe Burmese API errors.
 * Technical details go to server logs only, never to API responses.
 */
export function normalizeTranslationError(error: unknown, context: string): AppError {
  if (error instanceof AppError) return error;

  if (error instanceof TranslationProviderError) {
    console.error(`[translation:${context}] ${error.kind}`, {
      upstreamStatus: error.upstreamStatus,
      detail: error.message,
    });
    const key = KIND_TO_ERROR[error.kind];
    return new AppError(key, statusForError(key));
  }

  if (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  ) {
    console.error(`[translation:${context}] timeout`);
    return new AppError("PROVIDER_TIMEOUT", 504);
  }

  console.error(`[translation:${context}] unexpected provider failure`, {
    name: error instanceof Error ? error.name : "UnknownError",
  });
  return new AppError("PROVIDER_UNAVAILABLE", 502);
}

function statusForError(key: ErrorCodeKey): number {
  switch (key) {
    case "PROVIDER_NOT_CONFIGURED":
      return 503;
    case "PROVIDER_AUTH":
      return 502;
    case "PROVIDER_TIMEOUT":
      return 504;
    case "UNSUPPORTED_LANGUAGE":
    case "VALIDATION_ERROR":
      return 400;
    case "RATE_LIMITED":
      return 429;
    default:
      return 502;
  }
}

export function getSafeMessage(key: ErrorCodeKey): string {
  return ErrorCodes[key].message;
}
