import { AppError } from "@/lib/error_code";

/** Rejects unauthenticated access to private user resources. */
export function assertAuthenticated(userId: string | null): asserts userId is string {
  if (!userId) {
    throw new AppError("UNAUTHENTICATED", 401);
  }
}

/** Prevents one authenticated user from acting on another user's resource. */
export function assertOwner(
  resourceOwnerId: string | null | undefined,
  actorUserId: string | null,
): void {
  assertAuthenticated(actorUserId);
  if (!resourceOwnerId || resourceOwnerId !== actorUserId) {
    throw new AppError("FORBIDDEN", 403);
  }
}
