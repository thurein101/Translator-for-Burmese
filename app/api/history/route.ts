import {
  deleteTranslationForUser,
  getTranslationOwner,
  listTranslationsForUser,
} from "@/lib/data/translations";
import { AppError } from "@/lib/error_code";
import { getSession } from "@/lib/session";
import { apiError, apiSuccess } from "@/lib/security/api-response";
import { assertAuthenticated, assertOwner } from "@/lib/security/ownership";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { assertSameOrigin, readJsonBody } from "@/lib/security/request-limits";
import {
  deleteTranslationSchema,
  historyQuerySchema,
} from "@/lib/validation/translation";

export async function GET(request: Request) {
  try {
    const userId = await getSession().then((session) => session?.user?.id ?? null);
    if (!userId) throw new AppError("UNAUTHENTICATED", 401);

    const params = new URL(request.url).searchParams;
    const query = historyQuerySchema.safeParse({
      cursor: params.get("cursor") ?? undefined,
      limit: params.get("limit") ?? undefined,
    });
    if (!query.success) {
      throw new AppError("VALIDATION_ERROR", 400, query.error.flatten().fieldErrors);
    }

    const result = await listTranslationsForUser(userId, query.data);
    return apiSuccess(result);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const session = await getSession();
    const userId = session?.user?.id ?? null;
    assertAuthenticated(userId);

    await enforceRateLimit({
      subject: userId,
      authenticated: true,
      action: "write",
    });

    const parsed = deleteTranslationSchema.safeParse(await readJsonBody<unknown>(request));
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", 400, parsed.error.flatten().fieldErrors);
    }

    const ownerId = await getTranslationOwner(parsed.data.id);
    assertOwner(ownerId, userId);
    const deleted = await deleteTranslationForUser(userId, parsed.data.id);
    if (!deleted) throw new AppError("NOT_FOUND", 404);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return apiError(error);
  }
}
