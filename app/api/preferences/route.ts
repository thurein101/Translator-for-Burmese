import { getUserPreferences, saveUserPreferences } from "@/lib/data/preferences";
import { AppError } from "@/lib/error_code";
import { getSession } from "@/lib/session";
import { apiError, apiSuccess } from "@/lib/security/api-response";
import { assertAuthenticated } from "@/lib/security/ownership";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { assertSameOrigin, readJsonBody } from "@/lib/security/request-limits";
import { preferencesSchema } from "@/lib/validation/preferences";

export async function GET() {
  try {
    const userId = await getSession().then((session) => session?.user?.id ?? null);
    assertAuthenticated(userId);
    return apiSuccess(await getUserPreferences(userId));
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await getSession().then((session) => session?.user?.id ?? null);
    assertAuthenticated(userId);

    await enforceRateLimit({ subject: userId, authenticated: true, action: "write" });

    const parsed = preferencesSchema.safeParse(await readJsonBody<unknown>(request));
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", 400, parsed.error.flatten().fieldErrors);
    }

    return apiSuccess(await saveUserPreferences(userId, parsed.data));
  } catch (error) {
    return apiError(error);
  }
}
