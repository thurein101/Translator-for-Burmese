import assert from "node:assert/strict";
import test from "node:test";
import {
  translationRequestSchema,
  TRANSLATION_MAX_CHARS,
  translationRecordSchema,
} from "@/lib/validation/translation";
import { speechRecognizeSchema } from "@/lib/validation/voice";
import { preferencesSchema } from "@/lib/validation/preferences";
import { loginSchema, registerSchema } from "@/lib/validation/auth";

test("translation request trims text and defaults inputType", () => {
  const parsed = translationRequestSchema.safeParse({
    sourceText: "  မင်္ဂလာပါ  ",
    sourceLanguage: "auto",
    targetLanguage: "en",
  });
  assert.equal(parsed.success, true);
  if (!parsed.success) return;
  assert.equal(parsed.data.sourceText, "မင်္ဂလာပါ");
  assert.equal(parsed.data.inputType, "TEXT");
});

test("translation request rejects empty, too-long, and same-language inputs", () => {
  assert.equal(
    translationRequestSchema.safeParse({
      sourceText: "   ",
      sourceLanguage: "auto",
      targetLanguage: "my",
    }).success,
    false,
  );
  assert.equal(
    translationRequestSchema.safeParse({
      sourceText: "a".repeat(TRANSLATION_MAX_CHARS + 1),
      sourceLanguage: "my",
      targetLanguage: "en",
    }).success,
    false,
  );
  assert.equal(
    translationRequestSchema.safeParse({
      sourceText: "hello",
      sourceLanguage: "en",
      targetLanguage: "en",
    }).success,
    false,
  );
});

test("translation record requires valid provider and bounded text", () => {
  assert.equal(
    translationRecordSchema.safeParse({
      sourceText: "hello",
      translatedText: "မင်္ဂလာပါ",
      sourceLanguage: "en",
      targetLanguage: "my",
      provider: "google-v3",
      inputType: "TEXT",
    }).success,
    true,
  );
  assert.equal(
    translationRecordSchema.safeParse({
      sourceText: "hello",
      translatedText: "",
      sourceLanguage: "en",
      targetLanguage: "my",
      provider: "google-v3",
    }).success,
    false,
  );
});

test("speech recognition validation enforces size, mime, and base64 format", () => {
  const audioBase64 = Buffer.alloc(200, 1).toString("base64");
  const base = {
    language: "my",
    audioBase64,
    mimeType: "audio/webm",
    durationMs: 2000,
    sizeBytes: 200,
  };
  assert.equal(speechRecognizeSchema.safeParse(base).success, true);
  // Chrome MediaRecorder often includes codec params.
  const webmWithCodec = speechRecognizeSchema.safeParse({
    ...base,
    mimeType: "audio/webm;codecs=opus",
  });
  assert.equal(webmWithCodec.success, true);
  if (webmWithCodec.success) {
    assert.equal(webmWithCodec.data.mimeType, "audio/webm");
  }
  assert.equal(
    speechRecognizeSchema.safeParse({ ...base, mimeType: "audio/x-unknown" }).success,
    false,
  );
  assert.equal(
    speechRecognizeSchema.safeParse({ ...base, audioBase64: "not base64!!" }).success,
    false,
  );
  assert.equal(
    speechRecognizeSchema.safeParse({ ...base, durationMs: 60_000 }).success,
    false,
  );
  assert.equal(
    speechRecognizeSchema.safeParse({ ...base, sizeBytes: 200 * 1024 * 1024 }).success,
    false,
  );
});

test("preferences and auth schemas enforce defaults and password length", () => {
  assert.deepEqual(preferencesSchema.parse({}), {
    defaultSourceLanguage: "auto",
    defaultTargetLanguage: "my",
    interfaceLanguage: "my",
    themePreference: "system",
  });
  assert.equal(
    registerSchema.safeParse({
      name: "Myo",
      email: "myo@example.com",
      password: "short",
    }).success,
    false,
  );
  assert.equal(
    loginSchema.safeParse({ email: "MYO@EXAMPLE.COM", password: "secret" }).success,
    true,
  );
});
