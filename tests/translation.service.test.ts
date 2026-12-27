import assert from "node:assert/strict";
import test from "node:test";
import { AppError } from "@/lib/error_code";
import { TranslationProviderError } from "@/lib/translation/errors";
import { translateText } from "@/lib/translation/translation.service";
import type { NormalizedTranslation, TranslationProvider } from "@/lib/translation/types";

const sample: NormalizedTranslation = {
  sourceText: "Hello",
  translatedText: "မင်္ဂလာပါ",
  sourceLanguage: "en",
  targetLanguage: "my",
  detectedLanguage: null,
  provider: "mymemory",
  inputType: "TEXT",
};

function providerWith(result: Promise<NormalizedTranslation>): TranslationProvider {
  return {
    id: "mymemory",
    translate: async () => result,
  };
}

test("service validates inputs before invoking provider", async () => {
  let called = false;
  const provider: TranslationProvider = {
    id: "mymemory",
    translate: async () => {
      called = true;
      return sample;
    },
  };

  await assert.rejects(
    translateText(
      { sourceText: "Hello", sourceLanguage: "en", targetLanguage: "en" },
      provider,
    ),
    (error: unknown) => error instanceof AppError && error.code === "VALIDATION_ERROR",
  );
  assert.equal(called, false);
});

test("service reports provider-not-configured instead of fake translations", async () => {
  await assert.rejects(
    translateText(
      { sourceText: "Hello", sourceLanguage: "en", targetLanguage: "my" },
      null,
    ),
    (error: unknown) =>
      error instanceof AppError &&
      error.code === "PROVIDER_NOT_CONFIGURED" &&
      error.status === 503,
  );
});

test("service returns normalized translation from provider", async () => {
  const result = await translateText(
    { sourceText: "Hello", sourceLanguage: "en", targetLanguage: "my" },
    providerWith(Promise.resolve(sample)),
  );
  assert.deepEqual(result, sample);
});

test("service normalizes upstream failures without leaking provider details", async () => {
  await assert.rejects(
    translateText(
      { sourceText: "Hello", sourceLanguage: "en", targetLanguage: "my" },
      providerWith(
        Promise.reject(
          new TranslationProviderError("AUTH", "secret-token denied", 403),
        ),
      ),
    ),
    (error: unknown) =>
      error instanceof AppError &&
      error.code === "PROVIDER_AUTH" &&
      !error.message.includes("secret-token"),
  );

  await assert.rejects(
    translateText(
      { sourceText: "Hello", sourceLanguage: "en", targetLanguage: "my" },
      providerWith(new Promise(() => {})),
      25,
    ),
    (error: unknown) => error instanceof AppError && error.code === "PROVIDER_TIMEOUT",
  );
});
