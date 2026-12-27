import type { LanguageCode } from "@/lib/translation/language-registry";

export type SpeechEngine = "browser" | "google-v2";

export type SpeechRecognitionOutcome = {
  transcript: string;
  engine: SpeechEngine;
  language: LanguageCode;
};

export type SpeechStartOptions = {
  language: LanguageCode;
  onInterim?: (transcript: string) => void;
  onFinal?: (transcript: string) => void;
  onError?: (message: string) => void;
};
