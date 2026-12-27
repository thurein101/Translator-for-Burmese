export const AUTO_LANGUAGE = "auto" as const;

export const LANGUAGE_CODES = ["my", "en", "th", "vi", "ko", "ja"] as const;
export type LanguageCode = (typeof LANGUAGE_CODES)[number];
export type SourceLanguageCode = LanguageCode | typeof AUTO_LANGUAGE;

export type LanguageMeta = {
  code: LanguageCode;
  name: string;
  nativeName: string;
  burmeseName: string;
  /** BCP-47 tag for browser SpeechSynthesis / SpeechRecognition matching */
  bcp47: string;
  /** Verified Google Cloud Speech-to-Text v2 language code (chirp_2 in asia-southeast1) */
  speechCode: string;
};

/**
 * Registry-driven language list. Adding a new language requires one entry here
 * plus provider support verification; UI and validation derive from this list.
 */
export const LANGUAGES: readonly LanguageMeta[] = [
  {
    code: "my",
    name: "Burmese",
    nativeName: "မြန်မာ",
    burmeseName: "မြန်မာဘာသာ",
    bcp47: "my-MM",
    speechCode: "my-MM",
  },
  {
    code: "en",
    name: "English",
    nativeName: "English",
    burmeseName: "အင်္ဂလိပ်ဘာသာ",
    bcp47: "en-US",
    speechCode: "en-US",
  },
  {
    code: "th",
    name: "Thai",
    nativeName: "ไทย",
    burmeseName: "ထိုင်းဘာသာ",
    bcp47: "th-TH",
    speechCode: "th-TH",
  },
  {
    code: "vi",
    name: "Vietnamese",
    nativeName: "Tiếng Việt",
    burmeseName: "ဗီယက်နမ်ဘာသာ",
    bcp47: "vi-VN",
    speechCode: "vi-VN",
  },
  {
    code: "ko",
    name: "Korean",
    nativeName: "한국어",
    burmeseName: "ကိုးရီးယားဘာသာ",
    bcp47: "ko-KR",
    speechCode: "ko-KR",
  },
  {
    code: "ja",
    name: "Japanese",
    nativeName: "日本語",
    burmeseName: "ဂျပန်ဘာသာ",
    bcp47: "ja-JP",
    speechCode: "ja-JP",
  },
] as const;

const LANGUAGE_MAP = new Map<LanguageCode, LanguageMeta>(
  LANGUAGES.map((language) => [language.code, language]),
);

export function isLanguageCode(value: string): value is LanguageCode {
  return LANGUAGE_MAP.has(value as LanguageCode);
}

export function isSourceLanguageCode(value: string): value is SourceLanguageCode {
  return value === AUTO_LANGUAGE || isLanguageCode(value);
}

export function getLanguage(code: LanguageCode): LanguageMeta {
  const meta = LANGUAGE_MAP.get(code);
  if (!meta) throw new Error(`Unknown language code: ${code}`);
  return meta;
}

export function getPublicLanguages() {
  return LANGUAGES.map(({ code, name, nativeName, burmeseName, bcp47 }) => ({
    code,
    name,
    nativeName,
    burmeseName,
    bcp47,
  }));
}
