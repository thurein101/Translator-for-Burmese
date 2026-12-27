import assert from "node:assert/strict";
import test from "node:test";
import { AppError, ErrorCodes } from "@/lib/error_code";
import { normalizeTranslationError, TranslationProviderError } from "@/lib/translation/errors";
import {
  buildRateLimitKey,
  getRateLimitRule,
  isOverLimit,
} from "@/lib/security/rate-limit";
import {
  assertSameOrigin,
  getClientSubject,
  hashContent,
  MAX_JSON_BODY_BYTES,
  readJsonBody,
} from "@/lib/security/request-limits";

test("rate limit rules are stricter for guests than signed-in users", () => {
  assert.ok(
    getRateLimitRule(false, "translate").max < getRateLimitRule(true, "translate").max,
  );
  assert.equal(isOverLimit(20, 20), false);
  assert.equal(isOverLimit(21, 20), true);
  const key = buildRateLimitKey({
    scope: "guest",
    action: "translate",
    subject: "abc",
    windowStartMs: 1000,
  });
  assert.equal(key, "guest:translate:abc:1000");
});

test("error normalization returns safe Burmese messages only", () => {
  for (const [kind, expectedCode] of [
    ["NOT_CONFIGURED", "PROVIDER_NOT_CONFIGURED"],
    ["AUTH", "PROVIDER_AUTH"],
    ["UNAVAILABLE", "PROVIDER_UNAVAILABLE"],
    ["TIMEOUT", "PROVIDER_TIMEOUT"],
    ["RATE_LIMITED", "RATE_LIMITED"],
  ] as const) {
    const normalized = normalizeTranslationError(
      new TranslationProviderError(kind, "GOOGLE_APPLICATION_CREDENTIALS=/secret.json"),
      "test",
    );
    assert.ok(normalized instanceof AppError);
    assert.equal(normalized.code, expectedCode);
    assert.equal(normalized.message, ErrorCodes[expectedCode].message);
    assert.equal(normalized.message.includes("secret.json"), false);
  }
  assert.ok(
    normalizeTranslationError(new Error("stack trace details"), "test").message.length > 0,
  );
});

test("client subject hashes raw IP/user-agent and content hashing is stable", () => {
  const request = new Request("https://example.com/api/translate", {
    method: "POST",
    headers: {
      "x-forwarded-for": "203.0.113.10",
      "user-agent": "TestAgent/1.0",
    },
  });
  const subject = getClientSubject(request);
  assert.match(subject, /^[a-f0-9]{32}$/);
  assert.equal(subject.includes("203.0.113.10"), false);
  assert.equal(hashContent("မင်္ဂလာပါ"), hashContent("မင်္ဂလာပါ"));
});

test("same-origin check rejects cross-origin mutating requests", () => {
  const safeRequest = new Request("https://example.com/api/translate", {
    method: "POST",
    headers: { origin: "https://example.com" },
  });
  assert.doesNotThrow(() => assertSameOrigin(safeRequest));

  const unsafeRequest = new Request("https://example.com/api/translate", {
    method: "POST",
    headers: { origin: "https://evil.example" },
  });
  assert.throws(
    () => assertSameOrigin(unsafeRequest),
    (error: unknown) => error instanceof AppError && error.code === "FORBIDDEN",
  );
});

test("readJsonBody enforces byte limit without parsing oversized payloads", async () => {
  const small = new Request("https://example.com/api/translate", {
    method: "POST",
    body: JSON.stringify({ ok: true }),
  });
  assert.deepEqual(await readJsonBody<{ ok: boolean }>(small), { ok: true });

  const large = new Request("https://example.com/api/translate", {
    method: "POST",
    body: "x".repeat(MAX_JSON_BODY_BYTES + 1),
  });
  await assert.rejects(
    readJsonBody(large),
    (error: unknown) =>
      error instanceof AppError && error.code === "REQUEST_TOO_LARGE",
  );
});
