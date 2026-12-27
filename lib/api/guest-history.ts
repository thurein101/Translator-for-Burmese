import { MAX_GUEST_HISTORY_ENTRIES } from "@/lib/validation/guest-import";
import type { TranslationRecordInput } from "@/lib/validation/translation";

const STORAGE_KEY = "mt_guest_history_v1";

export type GuestHistoryEntry = TranslationRecordInput & {
  localId: string;
  createdAt: string;
};

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function readGuestHistory(): GuestHistoryEntry[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_GUEST_HISTORY_ENTRIES) as GuestHistoryEntry[];
  } catch {
    return [];
  }
}

export function addGuestHistoryEntry(record: TranslationRecordInput): GuestHistoryEntry[] {
  if (!isBrowser()) return [];
  const entry: GuestHistoryEntry = {
    ...record,
    localId:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`,
    createdAt: new Date().toISOString(),
  };

  const existing = readGuestHistory().filter(
    (item) =>
      !(
        item.sourceText === record.sourceText &&
        item.targetLanguage === record.targetLanguage
      ),
  );
  const next = [entry, ...existing].slice(0, MAX_GUEST_HISTORY_ENTRIES);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage quota or disabled localStorage must not break translation.
  }
  return next;
}

export function clearGuestHistory(): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function hasGuestHistory(): boolean {
  return readGuestHistory().length > 0;
}
