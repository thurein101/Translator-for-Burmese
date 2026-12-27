import { AppError } from "@/lib/error_code";
import { logUsage } from "@/lib/data/usage";
import { getSession } from "@/lib/session";
import { apiError, apiSuccess } from "@/lib/security/api-response";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import {
  assertSameOrigin,
  getClientSubject,
  MAX_AUDIO_BODY_BYTES,
  readJsonBody,
} from "@/lib/security/request-limits";
import { getGoogleSpeechProvider } from "@/lib/voice/google-speech.provider";
import {
  MAX_AUDIO_BYTES,
  speechRecognizeSchema,
} from "@/lib/validation/voice";

export async function POST(request: Request) {
  const session = await getSession().catch(() => null);
  const userId = session?.user?.id ?? null;
  const anonymousKey = getClientSubject(request);

  try {
    assertSameOrigin(request);
    const raw = await readJsonBody<unknown>(request, MAX_AUDIO_BODY_BYTES);
    const parsed = speechRecognizeSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", 400, parsed.error.flatten().fieldErrors);
    }

    const input = parsed.data;
    const decodedBytes = Buffer.from(input.audioBase64, "base64").byteLength;
    if (decodedBytes !== input.sizeBytes || decodedBytes > MAX_AUDIO_BYTES) {
      throw new AppError("VALIDATION_ERROR", 400);
    }

    await enforceRateLimit({
      subject: userId ?? anonymousKey,
      authenticated: Boolean(userId),
      action: "speech",
    });

    const provider = getGoogleSpeechProvider();
    if (!provider) {
      throw new AppError("PROVIDER_NOT_CONFIGURED", 503);
    }

    let result;
    try {
      result = await provider.recognize(input);
    } catch (error) {
      await logUsage({
        userId,
        anonymousKey,
        action: "SPEECH_RECOGNIZE_CLOUD",
        provider: "google-v2",
        sourceLanguage: input.language,
        inputCharacters: 0,
        success: false,
        errorCode: error instanceof AppError ? error.code : "INTERNAL_ERROR",
      });
      throw error;
    }

    await logUsage({
      userId,
      anonymousKey,
      action: "SPEECH_RECOGNIZE_CLOUD",
      provider: "google-v2",
      sourceLanguage: input.language,
      inputCharacters: result.transcript.length,
      success: true,
    });

    return apiSuccess({
      transcript: result.transcript,
      language: result.language,
      engine: "google-v2",
    });
  } catch (error) {
    return apiError(error);
  }
}
