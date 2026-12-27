import { z } from "zod";
import { AUTO_LANGUAGE, LANGUAGE_CODES } from "@/lib/translation/language-registry";

// Google Cloud Translation v3 translateText caps each content string at 1024 codepoints.
export const TRANSLATION_MAX_CHARS = 1000;
export const TRANSLATION_MIN_CHARS = 1;

export const sourceLanguageSchema = z.enum([AUTO_LANGUAGE, ...LANGUAGE_CODES]);
export const targetLanguageSchema = z.enum(LANGUAGE_CODES);
export const inputTypeSchema = z.enum(["TEXT", "VOICE"]);

export const translationRequestSchema = z
  .object({
    sourceText: z
      .string()
      .transform((value) => value.trim())
      .pipe(
        z
          .string()
          .min(TRANSLATION_MIN_CHARS)
          .max(TRANSLATION_MAX_CHARS),
      ),
    sourceLanguage: sourceLanguageSchema,
    targetLanguage: targetLanguageSchema,
    inputType: inputTypeSchema.default("TEXT"),
  })
  .superRefine((data, ctx) => {
    if (
      data.sourceLanguage !== AUTO_LANGUAGE &&
      data.sourceLanguage === data.targetLanguage
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["targetLanguage"],
        message: "Source and target languages must differ",
      });
    }
  });

export type TranslationRequest = z.infer<typeof translationRequestSchema>;

/** Shared record shape used by translation responses, saves, and guest import. */
export const translationRecordSchema = z.object({
  sourceText: z.string().min(TRANSLATION_MIN_CHARS).max(TRANSLATION_MAX_CHARS),
  translatedText: z.string().min(TRANSLATION_MIN_CHARS).max(TRANSLATION_MAX_CHARS * 2),
  sourceLanguage: sourceLanguageSchema,
  targetLanguage: targetLanguageSchema,
  detectedLanguage: targetLanguageSchema.nullable().optional(),
  provider: z.string().min(1).max(64),
  inputType: inputTypeSchema.default("TEXT"),
});

export type TranslationRecordInput = z.infer<typeof translationRecordSchema>;

export const historyQuerySchema = z.object({
  cursor: z.string().min(1).max(64).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type HistoryQuery = z.infer<typeof historyQuerySchema>;

export const deleteTranslationSchema = z.object({
  id: z.string().min(1).max(64),
});
