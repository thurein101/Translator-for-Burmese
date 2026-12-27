"use server";

import { saveTranslationForUser } from "@/lib/data/translations";
import { ErrorCodes } from "@/lib/error_code";
import { assertAuthenticated } from "@/lib/security/ownership";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { requireUserId } from "@/lib/session";
import { normalizeGuestImportEntries } from "@/lib/validation/guest-import";

export type GuestImportResult =
  | { success: true; imported: number }
  | { success: false; code: string; error: string };

/**
 * Imports a bounded, Zod-validated list of guest translations into the signed-in
 * user's own account. Ownership always comes from the server session.
 */
export async function importGuestHistory(rawEntries: unknown): Promise<GuestImportResult> {
  let userId: string;
  try {
    const sessionUserId = await requireUserId();
    assertAuthenticated(sessionUserId);
    userId = sessionUserId;
  } catch {
    return {
      success: false,
      code: ErrorCodes.UNAUTHENTICATED.code,
      error: ErrorCodes.UNAUTHENTICATED.message,
    };
  }

  const { entries, rejected } = normalizeGuestImportEntries(rawEntries);
  if (rejected > 0 && entries.length === 0) {
    return {
      success: false,
      code: ErrorCodes.VALIDATION_ERROR.code,
      error: ErrorCodes.VALIDATION_ERROR.message,
    };
  }

  try {
    await enforceRateLimit({ subject: userId, authenticated: true, action: "write" });
  } catch {
    return {
      success: false,
      code: ErrorCodes.RATE_LIMITED.code,
      error: ErrorCodes.RATE_LIMITED.message,
    };
  }

  let imported = 0;
  for (const entry of entries) {
    try {
      await saveTranslationForUser(userId, entry);
      imported += 1;
    } catch (error) {
      console.error("[guest-import] save failed", {
        name: error instanceof Error ? error.name : "UnknownError",
      });
      return {
        success: false,
        code: ErrorCodes.DATABASE_ERROR.code,
        error: ErrorCodes.DATABASE_ERROR.message,
      };
    }
  }

  return { success: true, imported };
}
