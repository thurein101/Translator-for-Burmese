import { getMyMemoryConfig } from "@/lib/env";
import {
  AUTO_LANGUAGE,
  isLanguageCode,
  type LanguageCode,
} from "@/lib/translation/language-registry";
import { TranslationProviderError } from "@/lib/translation/errors";
import type {
  NormalizedTranslation,
  TranslationProvider,
  TranslationProviderId,
  TranslationProviderRequest,
} from "@/lib/translation/types";

const PROVIDER_TIMEOUT_MS = 10_000;
const MYMEMORY_ENDPOINT = "https://api.mymemory.translated.net/get";
// MyMemory accepts up to 500 bytes/query in practice for free tier; we cap at 1000 chars
// at validation and send as a single query. Long/unsupported responses are rejected.
const MAX_QUERY_CHARS = 1000;

type MyMemoryMatch = {
  translation?: string;
  match?: number;
  quality?: string | number;
};

type MyMemoryResponse = {
  responseData?: { translatedText?: string; match?: number };
  responseStatus?: number | string;
  responseDetails?: string;
  quotaFinished?: boolean;
  matches?: MyMemoryMatch[];
};

type MyMemoryDependencies = {
  fetchImpl?: typeof fetch;
};

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code: string) => {
      const num = Number(code);
      return Number.isFinite(num) ? String.fromCodePoint(num) : _;
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, code: string) => {
      const num = Number.parseInt(code, 16);
      return Number.isFinite(num) ? String.fromCodePoint(num) : _;
    });
}

function looksLikeQuotaError(status: number, details: string): boolean {
  const hay = details.toLowerCase();
  return (
    status === 429 ||
    hay.includes("quota") ||
    hay.includes("limit") ||
    hay.includes("too many requests")
  );
}

function looksLikeUnsupportedPair(details: string): boolean {
  const hay = details.toLowerCase();
  return (
    hay.includes("no valid translation") ||
    hay.includes("invalid language pair") ||
    hay.includes("langpair") ||
    hay.includes("not supported")
  );
}

function isSuspiciousEcho(source: string, translated: string): boolean {
  const s = normalizeText(source).toLocaleLowerCase();
  const t = normalizeText(translated).toLocaleLowerCase();
  if (!s || !t) return true;
  // Identical echo is suspicious for cross-language translation, except very short tokens.
  return s === t && s.length > 2;
}

/**
 * Lightweight local script detection for the six supported app languages.
 * Used only when sourceLanguage is "auto" because MyMemory has no reliable
 * detect endpoint. This avoids an extra external dependency and stays within
 * the fixed supported registry.
 */
export function detectLanguageLocally(text: string): LanguageCode | null {
  const sample = text.slice(0, 500);
  const counts = {
    my: (sample.match(/[\u1000-\u109F\uAA60-\uAA7F\uA9E0-\uA9FF]/g) ?? []).length,
    th: (sample.match(/[\u0E00-\u0E7F]/g) ?? []).length,
    ko: (sample.match(/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/g) ?? []).length,
    ja: (sample.match(/[\u3040-\u30FF\u31F0-\u31FF]/g) ?? []).length,
    latin: (sample.match(/[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]/g) ?? []).length,
  };
  const total = counts.my + counts.th + counts.ko + counts.ja + counts.latin;
  if (total === 0) return null;

  const ranked: Array<[LanguageCode, number]> = [
    ["my", counts.my],
    ["th", counts.th],
    ["ko", counts.ko],
    ["ja", counts.ja],
  ];
  ranked.sort((a, b) => b[1] - a[1]);
  const [bestScript, bestCount] = ranked[0];
  if (bestCount > 0 && bestCount / Math.max(total, 1) >= 0.2) return bestScript;

  if (counts.latin > 0) {
    // Vietnamese uses dense Latin diacritics; English usually does not.
    const viMarks = (sample.match(/[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵĂÂĐÊÔƠƯ]/gi) ?? []).length;
    if (viMarks >= 2 || viMarks / counts.latin >= 0.03) return "vi";
    return "en";
  }
  return null;
}

export class MyMemoryTranslationProvider implements TranslationProvider {
  public readonly id: TranslationProviderId = "mymemory";
  private readonly fetchImpl: typeof fetch;
  private readonly email?: string;

  constructor(dependencies: MyMemoryDependencies = {}) {
    this.fetchImpl = dependencies.fetchImpl ?? fetch;
    this.email = getMyMemoryConfig()?.email;
  }

  async translate(
    request: TranslationProviderRequest,
  ): Promise<NormalizedTranslation> {
    const sourceText = request.sourceText;
    if (sourceText.length > MAX_QUERY_CHARS) {
      throw new TranslationProviderError("INVALID_REQUEST", "Translation input too long");
    }

    let sourceLanguage: LanguageCode;
    if (request.sourceLanguage === AUTO_LANGUAGE) {
      const detected = detectLanguageLocally(sourceText);
      if (!detected) {
        throw new TranslationProviderError(
          "INVALID_REQUEST",
          "Could not detect source language",
        );
      }
      sourceLanguage = detected;
    } else {
      sourceLanguage = request.sourceLanguage;
    }

    if (!isLanguageCode(sourceLanguage) || !isLanguageCode(request.targetLanguage)) {
      throw new TranslationProviderError("UNSUPPORTED_LANGUAGE", "Unsupported language code");
    }

    if (sourceLanguage === request.targetLanguage) {
      throw new TranslationProviderError(
        "INVALID_REQUEST",
        "Source and target languages must differ",
      );
    }

    const url = new URL(MYMEMORY_ENDPOINT);
    url.searchParams.set("q", sourceText);
    url.searchParams.set("langpair", `${sourceLanguage}|${request.targetLanguage}`);
    if (this.email) url.searchParams.set("de", this.email);

    let response: Response;
    try {
      response = await this.fetchImpl(url.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
        cache: "no-store",
      });
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new TranslationProviderError("TIMEOUT", "MyMemory request timed out");
      }
      const name = error instanceof Error ? error.name : "UnknownError";
      console.error("[translation:mymemory] network failure", { name });
      throw new TranslationProviderError("UNAVAILABLE", `MyMemory network failure (${name})`);
    }

    if (response.status === 429) {
      throw new TranslationProviderError("RATE_LIMITED", "MyMemory rate limited", 429);
    }
    if (!response.ok) {
      console.error("[translation:mymemory] upstream http error", {
        status: response.status,
      });
      throw new TranslationProviderError("UNAVAILABLE", "MyMemory unavailable", response.status);
    }

    let data: MyMemoryResponse;
    try {
      data = (await response.json()) as MyMemoryResponse;
    } catch {
      throw new TranslationProviderError("UNAVAILABLE", "MyMemory returned invalid JSON");
    }

    const status = Number(data.responseStatus ?? 0);
    const details = String(data.responseDetails ?? "");

    if (data.quotaFinished || looksLikeQuotaError(status, details)) {
      throw new TranslationProviderError("RATE_LIMITED", "MyMemory quota exhausted", status || 429);
    }
    if (status === 403) {
      throw new TranslationProviderError("RATE_LIMITED", "MyMemory denied request", 403);
    }
    if (status >= 400) {
      if (looksLikeUnsupportedPair(details)) {
        throw new TranslationProviderError(
          "UNSUPPORTED_LANGUAGE",
          `MyMemory unsupported pair: ${sourceLanguage}|${request.targetLanguage}`,
          status,
        );
      }
      console.error("[translation:mymemory] upstream error", {
        status,
        reason: details.slice(0, 120),
      });
      throw new TranslationProviderError("UNAVAILABLE", "MyMemory request failed", status);
    }

    const rawTranslated = data.responseData?.translatedText;
    if (typeof rawTranslated !== "string" || !rawTranslated.trim()) {
      throw new TranslationProviderError("UNAVAILABLE", "MyMemory response missing translation");
    }

    const translatedText = decodeHtmlEntities(rawTranslated).trim();
    if (!translatedText) {
      throw new TranslationProviderError("UNAVAILABLE", "MyMemory returned empty translation");
    }

    // MyMemory sometimes echoes source or returns an error-like string as "translation".
    if (details && looksLikeUnsupportedPair(details)) {
      throw new TranslationProviderError(
        "UNSUPPORTED_LANGUAGE",
        `MyMemory unsupported pair: ${sourceLanguage}|${request.targetLanguage}`,
        status,
      );
    }
    if (isSuspiciousEcho(sourceText, translatedText) && sourceLanguage !== request.targetLanguage) {
      // Allow identical only for extremely short tokens handled above; otherwise treat as failure.
      throw new TranslationProviderError(
        "UNAVAILABLE",
        "MyMemory returned source text unchanged",
      );
    }

    // Guard against obvious placeholder/error payloads returned as translated text.
    const lowered = translatedText.toLowerCase();
    if (
      lowered.includes("no query specified") ||
      lowered.includes("please specify") ||
      lowered === "null"
    ) {
      throw new TranslationProviderError("UNAVAILABLE", "MyMemory returned invalid translation text");
    }

    return {
      sourceText,
      translatedText,
      sourceLanguage,
      targetLanguage: request.targetLanguage,
      detectedLanguage: request.sourceLanguage === AUTO_LANGUAGE ? sourceLanguage : null,
      provider: this.id,
      inputType: request.inputType,
    };
  }
}
