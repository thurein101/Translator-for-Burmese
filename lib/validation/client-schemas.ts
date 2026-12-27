import { z } from "zod";
import type { Dictionary } from "@/lib/i18n";
import { AUTO_LANGUAGE } from "@/lib/translation/language-registry";
import {
  sourceLanguageSchema,
  targetLanguageSchema,
  TRANSLATION_MAX_CHARS,
} from "@/lib/validation/translation";

/** Client-only form schemas using the active interface language for messages. */
export function createTranslationFormSchema(t: Dictionary) {
  return z
    .object({
      sourceText: z
        .string()
        .trim()
        .min(1, t.validation.sourceRequired)
        .max(TRANSLATION_MAX_CHARS, t.validation.sourceTooLong),
      sourceLanguage: sourceLanguageSchema,
      targetLanguage: targetLanguageSchema,
    })
    .superRefine((data, ctx) => {
      if (
        data.sourceLanguage !== AUTO_LANGUAGE &&
        data.sourceLanguage === data.targetLanguage
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["targetLanguage"],
          message: t.validation.sameLanguage,
        });
      }
    });
}

export function createSettingsFormSchema(t: Dictionary) {
  return z
    .object({
      defaultSourceLanguage: sourceLanguageSchema,
      defaultTargetLanguage: targetLanguageSchema,
      themePreference: z.enum(["light", "dark", "system"]),
    })
    .superRefine((data, ctx) => {
      if (
        data.defaultSourceLanguage !== AUTO_LANGUAGE &&
        data.defaultSourceLanguage === data.defaultTargetLanguage
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["defaultTargetLanguage"],
          message: t.validation.sameLanguage,
        });
      }
    });
}

export function createLoginFormSchema(t: Dictionary) {
  return z.object({
    email: z.string().trim().toLowerCase().email(t.validation.invalidEmail),
    password: z.string().min(1, t.validation.required).max(72, t.validation.passwordTooLong),
  });
}

export function createRegisterFormSchema(t: Dictionary) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(2, t.validation.nameTooShort)
      .max(50, t.validation.nameTooLong),
    email: z.string().trim().toLowerCase().email(t.validation.invalidEmail),
    password: z
      .string()
      .min(8, t.validation.passwordTooShort)
      .max(72, t.validation.passwordTooLong),
  });
}
