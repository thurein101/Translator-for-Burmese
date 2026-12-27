import { getLanguage, type LanguageCode } from "@/lib/translation/language-registry";

function hasSpeechApi(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

function getVoices(): SpeechSynthesisVoice[] {
  if (!hasSpeechApi()) return [];
  return window.speechSynthesis.getVoices();
}

function normalizeLangTag(tag: string): string {
  return tag.trim().replace(/_/g, "-").toLowerCase();
}

function primarySubtag(tag: string): string {
  return normalizeLangTag(tag).split("-")[0] ?? "";
}

function voiceScore(voice: SpeechSynthesisVoice, target: string, prefix: string): number {
  const tag = normalizeLangTag(voice.lang);
  if (!tag || !prefix) return -1;
  // Never fall back to a different language's voice.
  if (tag !== target && primarySubtag(tag) !== prefix) return -1;

  let score = tag === target ? 100 : tag.startsWith(`${prefix}-`) ? 70 : 60;
  if (voice.localService) score += 10;
  if (voice.default) score += 5;
  return score;
}

function findVoice(language: LanguageCode): SpeechSynthesisVoice | null {
  const target = normalizeLangTag(getLanguage(language).bcp47);
  const prefix = primarySubtag(target);
  const voices = getVoices();

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;
  for (const voice of voices) {
    const score = voiceScore(voice, target, prefix);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return bestScore >= 0 ? best : null;
}

/** Real voice availability check; never claims support without an installed voice. */
export function hasSpeechSynthesisVoice(language: LanguageCode): boolean {
  return findVoice(language) !== null;
}

async function waitForVoices(timeoutMs = 1500): Promise<void> {
  if (!hasSpeechApi()) return;
  if (getVoices().length > 0) return;

  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.speechSynthesis.removeEventListener("voiceschanged", onVoicesChanged);
      clearTimeout(timer);
      resolve();
    };
    const onVoicesChanged = () => {
      if (getVoices().length > 0) finish();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    window.speechSynthesis.addEventListener("voiceschanged", onVoicesChanged);

    // Some browsers populate voices synchronously after a first access/getVoices() call.
    void getVoices();
  });
}

/** Waits for the browser's async voiceschanged event, then resolves to a real voice. */
export async function resolveSpeechSynthesisVoice(
  language: LanguageCode,
): Promise<SpeechSynthesisVoice | null> {
  if (!hasSpeechApi()) return null;
  const immediate = findVoice(language);
  if (immediate) return immediate;
  await waitForVoices();
  return findVoice(language);
}

/** Speaks text only when a real voice for the language exists; returns false otherwise. */
export async function speakText(
  text: string,
  language: LanguageCode,
  onEnd?: () => void,
): Promise<boolean> {
  const content = text.trim();
  if (!content) return false;

  const voice = await resolveSpeechSynthesisVoice(language);
  if (!voice || !hasSpeechApi()) {
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.voice = voice;
    // Use the actual installed voice tag; some engines reject mismatched lang/voice combos.
    utterance.lang = voice.lang || getLanguage(language).bcp47;
    utterance.rate = 1;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
