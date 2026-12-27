import { AppError } from "@/lib/error_code";
import { prisma } from "@/lib/prisma";

export type RateLimitAction = "translate" | "speech" | "write";

export type LimitRule = { max: number; windowMs: number };

const WINDOW_MS = 10 * 60 * 1000;

const LIMITS: Record<"guest" | "user", Record<RateLimitAction, LimitRule>> = {
  guest: {
    translate: { max: 20, windowMs: WINDOW_MS },
    speech: { max: 8, windowMs: WINDOW_MS },
    write: { max: 30, windowMs: WINDOW_MS },
  },
  user: {
    translate: { max: 80, windowMs: WINDOW_MS },
    speech: { max: 30, windowMs: WINDOW_MS },
    write: { max: 120, windowMs: WINDOW_MS },
  },
};

export function getRateLimitRule(
  authenticated: boolean,
  action: RateLimitAction,
): LimitRule {
  const scope = authenticated ? "user" : "guest";
  return LIMITS[scope][action];
}

export function buildRateLimitKey(params: {
  scope: "guest" | "user";
  action: RateLimitAction;
  subject: string;
  windowStartMs: number;
}): string {
  return `${params.scope}:${params.action}:${params.subject}:${params.windowStartMs}`;
}

export function isOverLimit(count: number, max: number): boolean {
  return count > max;
}

/**
 * PostgreSQL-backed fixed-window counter. Works across multiple instances
 * (unlike in-memory limiters) and uses an atomic upsert to avoid races.
 */
export async function enforceRateLimit(params: {
  subject: string;
  authenticated: boolean;
  action: RateLimitAction;
}): Promise<void> {
  const scope = params.authenticated ? "user" : "guest";
  const rule = LIMITS[scope][params.action];
  const windowStartMs = Math.floor(Date.now() / rule.windowMs) * rule.windowMs;
  const windowStart = new Date(windowStartMs);
  const expiresAt = new Date(windowStartMs + rule.windowMs + 60_000);
  const key = buildRateLimitKey({
    scope,
    action: params.action,
    subject: params.subject,
    windowStartMs,
  });

  try {
    const bucket = await prisma.rateLimitBucket.upsert({
      where: { key },
      create: {
        key,
        action: params.action,
        windowStart,
        count: 1,
        expiresAt,
      },
      update: { count: { increment: 1 } },
      select: { count: true },
    });

    if (isOverLimit(bucket.count, rule.max)) {
      throw new AppError("RATE_LIMITED", 429);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.error("[rate-limit] database failure", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
    // Fail closed to avoid unmetered abuse when storage is unavailable.
    throw new AppError("RATE_LIMITED", 429);
  }
}
