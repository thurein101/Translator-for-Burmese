import { createHash } from "node:crypto";
import { AppError } from "@/lib/error_code";

export const MAX_JSON_BODY_BYTES = 16_000;
export const MAX_AUDIO_BODY_BYTES = 7_000_000;

export async function readJsonBody<T>(
  request: Request,
  maxBytes = MAX_JSON_BODY_BYTES,
): Promise<T> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new AppError("REQUEST_TOO_LARGE", 413);
  }

  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    throw new AppError("REQUEST_TOO_LARGE", 413);
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AppError("VALIDATION_ERROR", 400);
  }
}

/** Hashed guest fingerprint; raw IP and user agent are never persisted. */
export function getClientSubject(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const userAgent = request.headers.get("user-agent") ?? "unknown";
  const raw = `${forwarded ?? "local"}|${userAgent}`;
  return createHash("sha256").update(raw).digest("hex").slice(0, 32);
}

export function hashContent(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Cookie-authenticated mutating requests must be same-origin to prevent CSRF.
 */
export function assertSameOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "same-origin" || fetchSite === "none") return;
  if (fetchSite && fetchSite !== "same-site") {
    throw new AppError("FORBIDDEN", 403);
  }

  const origin = request.headers.get("origin");
  if (!origin) return; // Non-browser clients without Origin rely on server auth + rate limits

  const expectedHost = new URL(request.url).host;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new AppError("FORBIDDEN", 403);
  }

  if (originHost !== expectedHost) {
    throw new AppError("FORBIDDEN", 403);
  }
}
