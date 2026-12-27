import { z } from "zod";
import { LANGUAGE_CODES } from "@/lib/translation/language-registry";

export const MAX_AUDIO_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_RECORDING_MS = 30_000;
export const MIN_RECORDING_MS = 300;

export const audioMimeTypes = [
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/wav",
  "audio/mpeg",
] as const;

function normalizeMimeType(value: string): string {
  return value.split(";")[0]?.trim().toLowerCase() ?? "";
}

export const speechRecognizeSchema = z.object({
  language: z.enum(LANGUAGE_CODES),
  audioBase64: z
    .string()
    .min(100)
    .max(Math.ceil((MAX_AUDIO_BYTES * 4) / 3) + 16)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/),
  // MediaRecorder often reports codec params (e.g. "audio/webm;codecs=opus").
  // Normalize to the base MIME type for validation; Google uses autoDecodingConfig.
  mimeType: z
    .string()
    .transform(normalizeMimeType)
    .pipe(z.enum(audioMimeTypes)),
  durationMs: z.number().int().min(MIN_RECORDING_MS).max(MAX_RECORDING_MS),
  sizeBytes: z.number().int().min(64).max(MAX_AUDIO_BYTES),
});

export type SpeechRecognizeRequest = z.infer<typeof speechRecognizeSchema>;
