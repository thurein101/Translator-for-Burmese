import { AppError } from "@/lib/error_code";
import { getSession } from "@/lib/session";
import { saveTranslationForUser } from "@/lib/data/translations";
import { logUsage } from "@/lib/data/usage";
import { apiError, apiSuccess } from "@/lib/security/api-response";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import {
  assertSameOrigin,
  getClientSubject,
  readJsonBody,
} from "@/lib/security/request-limits";
import { translateText } from "@/lib/translation/translation.service";
import { translationRequestSchema } from "@/lib/validation/translation";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const raw = await readJsonBody<unknown>(request);
    const parsed = translationRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", 400, parsed.error.flatten().fieldErrors);
    }

    const session = await getSession();
    const userId = session?.user?.id ?? null;
    const anonymousKey = getClientSubject(request);

    await enforceRateLimit({
      subject: userId ?? anonymousKey,
      authenticated: Boolean(userId),
      action: "translate",
    });

    const input = parsed.data;
    let result;
    try {
      result = await translateText(input);
    } catch (error) {
      await logUsage({
        userId,
        anonymousKey,
        action: input.inputType === "VOICE" ? "TRANSLATE_VOICE" : "TRANSLATE_TEXT",
        sourceLanguage: input.sourceLanguage === "auto" ? null : input.sourceLanguage,
        targetLanguage: input.targetLanguage,
        inputCharacters: input.sourceText.length,
        success: false,
        errorCode: error && typeof error === "object" && "code" in error
          ? String((error as { code?: unknown }).code ?? "INTERNAL_ERROR")
          : "INTERNAL_ERROR",
      });
      throw error;
    }

    let savedTranslationId: string | null = null;
    if (userId) {
      try {
        const saved = await saveTranslationForUser(userId, result);
        savedTranslationId = saved.id;
      } catch (error) {
        // Translation succeeded; history persistence failure must not lose the result.
        console.error("[translate] history save failed", {
          name: error instanceof Error ? error.name : "UnknownError",
        });
      }
    }

    await logUsage({
      userId,
      anonymousKey,
      action: input.inputType === "VOICE" ? "TRANSLATE_VOICE" : "TRANSLATE_TEXT",
      provider: result.provider,
      sourceLanguage: result.sourceLanguage,
      targetLanguage: result.targetLanguage,
      inputCharacters: input.sourceText.length,
      success: true,
    });

    return apiSuccess({ ...result, savedTranslationId }, 200);
  } catch (error) {
    return apiError(error);
  }
}
