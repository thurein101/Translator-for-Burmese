import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_GUEST_HISTORY_ENTRIES,
  normalizeGuestImportEntries,
} from "@/lib/validation/guest-import";
import type { TranslationRecordInput } from "@/lib/validation/translation";

function record(index: number): TranslationRecordInput {
  return {
    sourceText: `hello ${index}`,
    translatedText: `မင်္ဂလာပါ ${index}`,
    sourceLanguage: "en",
    targetLanguage: "my",
    detectedLanguage: "en",
    provider: "google-v3",
    inputType: "TEXT",
  };
}

test("guest import accepts valid entries and deduplicates by content", () => {
  const result = normalizeGuestImportEntries([record(1), record(1), record(2)]);
  assert.equal(result.rejected, 0);
  assert.equal(result.entries.length, 2);
  assert.equal(result.entries[0]?.sourceText, "hello 1");
  assert.equal(result.entries[1]?.sourceText, "hello 2");
});

test("guest import rejects malformed entries and unknown languages", () => {
  assert.equal(normalizeGuestImportEntries({ entries: [record(1)] }).rejected, 1);
  assert.equal(
    normalizeGuestImportEntries([{ ...record(1), targetLanguage: "zz" }]).rejected,
    1,
  );
  assert.equal(
    normalizeGuestImportEntries([{ ...record(1), provider: "fake-mock" }]).entries.length,
    1, // provider is a bounded string; ownership is enforced by server session
  );
});

test("guest import rejects payloads above the configured cap", () => {
  const many = Array.from({ length: MAX_GUEST_HISTORY_ENTRIES + 10 }, (_, i) =>
    record(i),
  );
  const result = normalizeGuestImportEntries(many);
  assert.equal(result.entries.length, 0);
  assert.ok(result.rejected > MAX_GUEST_HISTORY_ENTRIES);

  const atCap = Array.from({ length: MAX_GUEST_HISTORY_ENTRIES }, (_, i) => record(i));
  assert.equal(normalizeGuestImportEntries(atCap).entries.length, MAX_GUEST_HISTORY_ENTRIES);
});
