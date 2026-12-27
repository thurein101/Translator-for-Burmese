import { prisma } from "@/lib/prisma";
import type { UsageAction } from "@/lib/generated/prisma/enums";

/** Records metadata only; never stores source or translated text. */
export async function logUsage(params: {
  userId?: string | null;
  anonymousKey?: string | null;
  action: UsageAction;
  provider?: string | null;
  sourceLanguage?: string | null;
  targetLanguage?: string | null;
  inputCharacters: number;
  success: boolean;
  errorCode?: string | null;
}): Promise<void> {
  try {
    await prisma.usageLog.create({
      data: {
        userId: params.userId ?? null,
        anonymousKey: params.userId ? null : (params.anonymousKey ?? null),
        action: params.action,
        provider: params.provider ?? null,
        sourceLanguage: params.sourceLanguage ?? null,
        targetLanguage: params.targetLanguage ?? null,
        inputCharacters: params.inputCharacters,
        success: params.success,
        errorCode: params.errorCode ?? null,
      },
    });
  } catch (error) {
    // Telemetry must never break a translation request.
    console.error("[usage] log failed", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
  }
}
