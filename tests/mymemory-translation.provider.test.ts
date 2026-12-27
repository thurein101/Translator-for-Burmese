import assert from "node:assert/strict";
import test from "node:test";
import {
  detectLanguageLocally,
  MyMemoryTranslationProvider,
} from "@/lib/translation/mymemory-translation.provider";
import { TranslationProviderError } from "@/lib/translation/errors";

type MockCall = { url: string; init?: RequestInit };

function createProvider(options: {
  responses: Array<{ status: number; payload: unknown; contentType?: string }>;
}) {
  const calls: MockCall[] = [];
  let index = 0;
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = options.responses[index++];
    if (!response) throw new Error("Unexpected extra fetch");
    calls.push({ url: String(input), init });
    return new Response(JSON.stringify(response.payload), {
      status: response.status,
      headers: { "Content-Type": response.contentType ?? "application/json" },
    });
  }) as typeof fetch;

  return { provider: new MyMemoryTranslationProvider({ fetchImpl }), calls };
}

test("translates using MyMemory GET endpoint and returns normalized result", async () => {
  const { provider, calls } = createProvider({
    responses: [
      {
        status: 200,
        payload: {
          responseData: { translatedText: "မင်္ဂလာပါ", match: 1 },
          responseStatus: 200,
          responseDetails: "",
          matches: [{ translation: "မင်္ဂလာပါ", match: 1 }],
        },
      },
    ],
  });

  const result = await provider.translate({
    sourceText: "Hello",
    sourceLanguage: "en",
    targetLanguage: "my",
    inputType: "TEXT",
  });

  assert.deepEqual(result, {
    sourceText: "Hello",
    translatedText: "မင်္ဂလာပါ",
    sourceLanguage: "en",
    targetLanguage: "my",
    detectedLanguage: null,
    provider: "mymemory",
    inputType: "TEXT",
  });
  assert.equal(calls.length, 1);
  const url = new URL(calls[0]!.url);
  assert.equal(url.origin + url.pathname, "https://api.mymemory.translated.net/get");
  assert.equal(url.searchParams.get("q"), "Hello");
  assert.equal(url.searchParams.get("langpair"), "en|my");
});

test("auto-detects Burmese locally and translates to English", async () => {
  const { provider, calls } = createProvider({
    responses: [
      {
        status: 200,
        payload: {
          responseData: { translatedText: "Hello", match: 0.9 },
          responseStatus: 200,
        },
      },
    ],
  });

  const result = await provider.translate({
    sourceText: "မင်္ဂလာပါ",
    sourceLanguage: "auto",
    targetLanguage: "en",
    inputType: "VOICE",
  });

  assert.equal(result.sourceLanguage, "my");
  assert.equal(result.detectedLanguage, "my");
  assert.equal(result.inputType, "VOICE");
  const url = new URL(calls[0]!.url);
  assert.equal(url.searchParams.get("langpair"), "my|en");
});

test("rejects unsupported/unknown detected language for auto input", async () => {
  const { provider } = createProvider({ responses: [] });
  await assert.rejects(
    provider.translate({
      sourceText: "12345 67890",
      sourceLanguage: "auto",
      targetLanguage: "en",
      inputType: "TEXT",
    }),
    (error: unknown) =>
      error instanceof TranslationProviderError && error.kind === "INVALID_REQUEST",
  );
});

test("maps quota/rate-limit responses to RATE_LIMITED", async () => {
  const { provider } = createProvider({
    responses: [
      {
        status: 200,
        payload: {
          responseData: { translatedText: "" },
          responseStatus: 429,
          responseDetails: "QUOTA EXCEEDED",
          quotaFinished: true,
        },
      },
    ],
  });

  await assert.rejects(
    provider.translate({
      sourceText: "Hello",
      sourceLanguage: "en",
      targetLanguage: "my",
      inputType: "TEXT",
    }),
    (error: unknown) =>
      error instanceof TranslationProviderError && error.kind === "RATE_LIMITED",
  );
});

test("rejects missing or echoed translation payloads", async () => {
  const { provider } = createProvider({
    responses: [
      {
        status: 200,
        payload: { responseData: { translatedText: "Hello" }, responseStatus: 200 },
      },
    ],
  });

  await assert.rejects(
    provider.translate({
      sourceText: "Hello",
      sourceLanguage: "en",
      targetLanguage: "my",
      inputType: "TEXT",
    }),
    (error: unknown) =>
      error instanceof TranslationProviderError && error.kind === "UNAVAILABLE",
  );
});

test("maps non-ok HTTP responses to safe provider errors", async () => {
  const { provider } = createProvider({
    responses: [{ status: 503, payload: { error: "down" } }],
  });
  await assert.rejects(
    provider.translate({
      sourceText: "Hello",
      sourceLanguage: "en",
      targetLanguage: "my",
      inputType: "TEXT",
    }),
    (error: unknown) =>
      error instanceof TranslationProviderError && error.kind === "UNAVAILABLE",
  );
});

test("local detector distinguishes supported scripts", () => {
  assert.equal(detectLanguageLocally("မင်္ဂလာပါ"), "my");
  assert.equal(detectLanguageLocally("สวัสดีครับ"), "th");
  assert.equal(detectLanguageLocally("안녕하세요"), "ko");
  assert.equal(detectLanguageLocally("こんにちは"), "ja");
  assert.equal(detectLanguageLocally("Xin chào bạn"), "vi");
  assert.equal(detectLanguageLocally("Hello there"), "en");
});
