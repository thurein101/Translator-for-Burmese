import { GoogleAuth } from "google-auth-library";
import { getGoogleCloudConfig, type GoogleCloudConfig } from "@/lib/env";
import { AppError } from "@/lib/error_code";
import { getLanguage, type LanguageCode } from "@/lib/translation/language-registry";
import type { SpeechRecognizeRequest } from "@/lib/validation/voice";

const CLOUD_PLATFORM_SCOPE = "https://www.googleapis.com/auth/cloud-platform";
const PROVIDER_TIMEOUT_MS = 15_000;

type GoogleSpeechDependencies = {
  fetchImpl?: typeof fetch;
  getAccessToken?: () => Promise<string>;
};

type RecognizeResponse = {
  results?: Array<{
    alternatives?: Array<{ transcript?: string }>;
  }>;
};

/**
 * Verified Google Cloud Speech-to-Text v2 (chirp_2 in asia-southeast1).
 * Accepts short in-memory audio only; raw audio is never persisted or logged.
 */
export class GoogleSpeechProvider {
  private readonly config: GoogleCloudConfig;
  private readonly fetchImpl: typeof fetch;
  private readonly getAccessToken: () => Promise<string>;

  constructor(config: GoogleCloudConfig, dependencies: GoogleSpeechDependencies = {}) {
    this.config = config;
    this.fetchImpl = dependencies.fetchImpl ?? fetch;
    this.getAccessToken = dependencies.getAccessToken ?? this.createDefaultTokenProvider();
  }

  async recognize(
    request: SpeechRecognizeRequest,
  ): Promise<{ transcript: string; language: LanguageCode }> {
    const language = getLanguage(request.language);
    const host =
      this.config.location === "global"
        ? "https://speech.googleapis.com"
        : `https://${this.config.location}-speech.googleapis.com`;
    const parent =
      this.config.location === "global"
        ? `projects/${this.config.projectId}`
        : `projects/${this.config.projectId}/locations/${this.config.location}`;
    const url = `${host}/v2/${parent}/recognizers/_:recognize`;

    // Safe diagnostic metadata only (no audio/base64, transcript, token, or credentials).
    console.info("[speech:google-v2] recognize request", {
      location: this.config.location,
      model: "chirp_2",
      language: language.speechCode,
      mimeType: request.mimeType,
      durationMs: request.durationMs,
      sizeBytes: request.sizeBytes,
    });

    const body = {
      config: {
        model: "chirp_2",
        languageCodes: [language.speechCode],
        autoDecodingConfig: {},
      },
      content: request.audioBase64,
    };

    const token = await this.getAccessToken();
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
        cache: "no-store",
      });
    } catch (error) {
      console.error("[speech:google-v2] network failure", {
        reason: error instanceof Error ? error.name : "UnknownError",
      });
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new AppError("PROVIDER_TIMEOUT", 504);
      }
      throw new AppError("SPEECH_FAILED", 502);
    }

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as
        | { error?: { status?: string; message?: string; code?: number } }
        | null;
      const googleStatus = payload?.error?.status ?? "unknown";
      const rawMessage =
        typeof payload?.error?.message === "string" ? payload.error.message : "unknown";
      // Redact project/resource identifiers from upstream message before logging.
      const googleMessage = rawMessage
        .replace(/projects\/[^/\s]+/g, "projects/***")
        .slice(0, 300);
      console.error("[speech:google-v2] upstream error", {
        httpStatus: response.status,
        googleStatus,
        googleMessage,
        // Safe diagnostics only: no audio content, transcript text, tokens, or credentials.
        location: this.config.location,
        model: "chirp_2",
        language: language.speechCode,
        mimeType: request.mimeType,
        durationMs: request.durationMs,
        sizeBytes: request.sizeBytes,
      });
      if (response.status === 401 || response.status === 403) {
        throw new AppError("PROVIDER_AUTH", 502);
      }
      if (response.status === 429) {
        throw new AppError("RATE_LIMITED", 429);
      }
      if (response.status === 400) {
        throw new AppError("SPEECH_FAILED", 400);
      }
      throw new AppError("PROVIDER_UNAVAILABLE", 502);
    }

    const data = (await response.json()) as RecognizeResponse;
    const transcript =
      data.results
        ?.map((result) => result.alternatives?.[0]?.transcript ?? "")
        .join(" ")
        .trim() ?? "";

    if (!transcript) {
      console.warn("[speech:google-v2] empty transcript", {
        language: language.speechCode,
        mimeType: request.mimeType,
        durationMs: request.durationMs,
        sizeBytes: request.sizeBytes,
      });
      throw new AppError("SPEECH_FAILED", 422);
    }

    console.info("[speech:google-v2] recognize success", {
      language: language.speechCode,
      transcriptChars: transcript.length,
    });

    // Cap to the same translation input limit and never echo raw audio.
    return { transcript: transcript.slice(0, 1000), language: request.language };
  }

  private createDefaultTokenProvider(): () => Promise<string> {
    const auth = new GoogleAuth({
      scopes: [CLOUD_PLATFORM_SCOPE],
      ...(this.config.credentialsPath
        ? { keyFile: this.config.credentialsPath }
        : {}),
    });

    return async () => {
      const client = await auth.getClient();
      const accessToken = await client.getAccessToken();
      if (!accessToken.token) {
        throw new AppError("PROVIDER_AUTH", 502);
      }
      return accessToken.token;
    };
  }
}

export function getGoogleSpeechProvider(): GoogleSpeechProvider | null {
  const config = getGoogleCloudConfig();
  return config ? new GoogleSpeechProvider(config) : null;
}
