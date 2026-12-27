import { z } from "zod";
import { translationRecordSchema, type TranslationRecordInput } from "./translation";

export const MAX_GUEST_HISTORY_ENTRIES = 50;

export const guestImportSchema = z.object({
  entries: z
    .array(translationRecordSchema)
    .max(MAX_GUEST_HISTORY_ENTRIES)
    .default([]),
});

export type GuestImportInput = z.infer<typeof guestImportSchema>;

/** Validates and deduplicates untrusted localStorage guest history before import. */
export function normalizeGuestImportEntries(raw: unknown): {
  entries: TranslationRecordInput[];
  rejected: number;
} {
  const parsed = guestImportSchema.safeParse({ entries: raw });
  if (!parsed.success) {
    return { entries: [], rejected: Array.isArray(raw) ? raw.length : 1 };
  }

  const seen = new Set<string>();
  const entries: TranslationRecordInput[] = [];
  for (const entry of parsed.data.entries) {
    const key = `${entry.sourceText}\u0000${entry.sourceLanguage}\u0000${entry.targetLanguage}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push(entry);
  }
  return { entries, rejected: 0 };
}
