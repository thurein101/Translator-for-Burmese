import type {
  LanguageCode,
  SourceLanguageCode,
} from "@/lib/translation/language-registry";

export type TranslationProviderId = "mymemory";
export type TranslationInputType = "TEXT" | "VOICE";

export type TranslationProviderRequest = {
  sourceText: string;
  sourceLanguage: SourceLanguageCode;
  targetLanguage: LanguageCode;
  inputType: TranslationInputType;
};

/** Provider-agnostic response returned to the application and API. */
export type NormalizedTranslation = {
  sourceText: string;
  translatedText: string;
  sourceLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  detectedLanguage: LanguageCode | null;
  provider: TranslationProviderId;
  inputType: TranslationInputType;
};

export interface TranslationProvider {
  readonly id: TranslationProviderId;
  translate(
    request: TranslationProviderRequest,
  ): Promise<NormalizedTranslation>;
}
