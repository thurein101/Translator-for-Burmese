import {
  addFavoriteForUser,
  listFavoritesForUser,
  removeFavoriteForUser,
} from "@/lib/data/favorites";
import { AppError } from "@/lib/error_code";
import { getSession } from "@/lib/session";
import { apiError, apiSuccess } from "@/lib/security/api-response";
import { assertAuthenticated } from "@/lib/security/ownership";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { assertSameOrigin, readJsonBody } from "@/lib/security/request-limits";
import {
  favoriteCreateSchema,
  favoriteDeleteSchema,
} from "@/lib/validation/favorites";
import { historyQuerySchema } from "@/lib/validation/translation";

export async function GET(request: Request) {
  try {
    const userId = await getSession().then((session) => session?.user?.id ?? null);
    assertAuthenticated(userId);

    const params = new URL(request.url).searchParams;
    const query = historyQuerySchema.safeParse({
      cursor: params.get("cursor") ?? undefined,
      limit: params.get("limit") ?? undefined,
    });
    if (!query.success) {
      throw new AppError("VALIDATION_ERROR", 400, query.error.flatten().fieldErrors);
    }

    return apiSuccess(await listFavoritesForUser(userId, query.data));
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await getSession().then((session) => session?.user?.id ?? null);
    assertAuthenticated(userId);

    await enforceRateLimit({ subject: userId, authenticated: true, action: "write" });

    const parsed = favoriteCreateSchema.safeParse(await readJsonBody<unknown>(request));
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", 400, parsed.error.flatten().fieldErrors);
    }

    return apiSuccess(await addFavoriteForUser(userId, parsed.data), 201);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await getSession().then((session) => session?.user?.id ?? null);
    assertAuthenticated(userId);

    await enforceRateLimit({ subject: userId, authenticated: true, action: "write" });

    const parsed = favoriteDeleteSchema.safeParse(await readJsonBody<unknown>(request));
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", 400, parsed.error.flatten().fieldErrors);
    }

    const deleted = await removeFavoriteForUser(userId, parsed.data.translationId);
    if (!deleted) throw new AppError("NOT_FOUND", 404);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return apiError(error);
  }
}
