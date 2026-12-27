import { AppError } from "@/lib/error_code";
import { normalizeTranslationError, TranslationProviderError } from "@/lib/translation/errors";
import { getTranslationProvider } from "@/lib/translation/provider";
import type { NormalizedTranslation, TranslationProvider } from "@/lib/translation/types";
import { translationRequestSchema, type TranslationRequest } from "@/lib/validation/translation";

const SERVICE_TIMEOUT_MS = 10_000;

export async function translateText(
  rawInput: unknown,
  providerOverride?: TranslationProvider | null,
  timeoutMs = SERVICE_TIMEOUT_MS,
): Promise<NormalizedTranslation> {
  const parsed = translationRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      "VALIDATION_ERROR",
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  const provider =
    providerOverride === undefined ? getTranslationProvider() : providerOverride;
  if (!provider) {
    throw new AppError("PROVIDER_NOT_CONFIGURED", 503);
  }

  const input: TranslationRequest = parsed.data;

  try {
    return await withTimeout(provider.translate(input), timeoutMs);
  } catch (error) {
    throw normalizeTranslationError(error, "service");
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new TranslationProviderError("TIMEOUT", "Service timeout"));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
