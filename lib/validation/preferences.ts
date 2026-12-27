import { z } from "zod";
import { sourceLanguageSchema, targetLanguageSchema } from "./translation";

export const preferencesSchema = z.object({
  defaultSourceLanguage: sourceLanguageSchema.default("auto"),
  defaultTargetLanguage: targetLanguageSchema.default("my"),
  interfaceLanguage: z.enum(["my", "en"]).default("my"),
  themePreference: z.enum(["light", "dark", "system"]).default("system"),
});

export type PreferencesInput = z.infer<typeof preferencesSchema>;
