import { getLanguage } from "@/lib/translation/language-registry";
import { MAX_RECORDING_MS } from "@/lib/validation/voice";
import type { SpeechStartOptions } from "@/lib/voice/types";

type BrowserSpeechEvent = {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
};

type BrowserSpeechErrorEvent = { error: string; message?: string };

type BrowserSpeechRecognitionInstance = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: BrowserSpeechEvent) => void) | null;
  onerror: ((event: BrowserSpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
};

type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognitionInstance;

type SpeechWindow = Window & {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
};

function getConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const candidate = window as SpeechWindow;
  return candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition ?? null;
}

export function isBrowserSpeechRecognitionSupported(): boolean {
  return getConstructor() !== null;
}

/**
 * Wraps browser SpeechRecognition with a hard 30s recording cap.
 * Callers should fall back to the verified server provider when unsupported or
 * when recognition fails. No audio is sent anywhere by this browser path.
 */
export function startBrowserSpeechRecognition(options: SpeechStartOptions): () => void {
  const Constructor = getConstructor();
  if (!Constructor) {
    options.onError?.("SPEECH_UNSUPPORTED");
    return () => {};
  }

  const recognition = new Constructor();
  recognition.lang = getLanguage(options.language).bcp47;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let stopped = false;
  let finalTranscript = "";
  let receivedFinal = false;

  const timeout = setTimeout(() => {
    if (!stopped) recognition.stop();
  }, MAX_RECORDING_MS);

  const cleanup = () => {
    stopped = true;
    clearTimeout(timeout);
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
  };

  recognition.onresult = (event) => {
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const text = result?.[0]?.transcript ?? "";
      if (result?.isFinal) {
        finalTranscript += text;
        receivedFinal = true;
      } else {
        options.onInterim?.(text);
      }
    }
  };

  recognition.onerror = (event) => {
    cleanup();
    options.onError?.(event.error || "SPEECH_FAILED");
  };

  recognition.onend = () => {
    const wasAborted = stopped;
    cleanup();
    const transcript = finalTranscript.trim();
    if (receivedFinal && transcript) {
      options.onFinal?.(transcript);
    } else if (!wasAborted) {
      options.onError?.("SPEECH_FAILED");
    }
  };

  try {
    recognition.start();
  } catch {
    cleanup();
    options.onError?.("SPEECH_FAILED");
  }

  return () => {
    cleanup();
    try {
      recognition.abort();
    } catch {
      // Ignore abort failures on already-ended recognizers.
    }
  };
}
