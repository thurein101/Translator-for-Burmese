import assert from "node:assert/strict";
import test from "node:test";
import { AppError, ErrorCodes } from "@/lib/error_code";
import { assertAuthenticated, assertOwner } from "@/lib/security/ownership";

test("assertAuthenticated rejects missing sessions", () => {
  assert.throws(
    () => assertAuthenticated(null),
    (error: unknown) =>
      error instanceof AppError &&
      error.code === ErrorCodes.UNAUTHENTICATED.code &&
      error.status === 401,
  );
  assert.doesNotThrow(() => assertAuthenticated("user-1"));
});

test("assertOwner blocks cross-account access and missing resources", () => {
  assert.doesNotThrow(() => assertOwner("user-1", "user-1"));
  assert.throws(
    () => assertOwner("user-2", "user-1"),
    (error: unknown) => error instanceof AppError && error.code === "FORBIDDEN",
  );
  assert.throws(
    () => assertOwner(null, "user-1"),
    (error: unknown) => error instanceof AppError && error.code === "FORBIDDEN",
  );
  assert.throws(
    () => assertOwner("user-1", null),
    (error: unknown) => error instanceof AppError && error.code === "UNAUTHENTICATED",
  );
});
