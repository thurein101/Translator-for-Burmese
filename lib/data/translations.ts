import { hashContent } from "@/lib/security/request-limits";
import { prisma } from "@/lib/prisma";
import type { TranslationRecordInput } from "@/lib/validation/translation";
import type { HistoryQuery } from "@/lib/validation/translation";

export function buildTranslationHash(record: {
  sourceText: string;
  sourceLanguage: string;
  targetLanguage: string;
}): string {
  return hashContent(
    `${record.sourceText}\u0000${record.sourceLanguage}\u0000${record.targetLanguage}`,
  );
}

export type TranslationItem = {
  id: string;
  sourceText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  detectedLanguage: string | null;
  provider: string;
  inputType: string;
  createdAt: string;
  isFavorite?: boolean;
};

function serializeTranslation(
  row: {
    id: string;
    sourceText: string;
    translatedText: string;
    sourceLanguage: string;
    targetLanguage: string;
    detectedLanguage: string | null;
    provider: string;
    inputType: string;
    createdAt: Date;
  },
  isFavorite?: boolean,
): TranslationItem {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    ...(isFavorite === undefined ? {} : { isFavorite }),
  };
}

/** Deduplicates repeated identical translations for the same user. */
export async function saveTranslationForUser(
  userId: string,
  record: TranslationRecordInput,
): Promise<TranslationItem> {
  const contentHash = buildTranslationHash(record);
  const existing = await prisma.translation.findFirst({
    where: { userId, contentHash },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  const data = {
    sourceText: record.sourceText,
    translatedText: record.translatedText,
    sourceLanguage: record.sourceLanguage,
    targetLanguage: record.targetLanguage,
    detectedLanguage: record.detectedLanguage ?? null,
    provider: record.provider,
    inputType: record.inputType,
    contentHash,
  };

  const row = existing
    ? await prisma.translation.update({
        where: { id: existing.id },
        data,
      })
    : await prisma.translation.create({
        data: { ...data, userId },
      });

  return serializeTranslation(row);
}

export async function listTranslationsForUser(
  userId: string,
  query: HistoryQuery,
): Promise<{ items: TranslationItem[]; nextCursor: string | null; hasMore: boolean }> {
  const rows = await prisma.translation.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: query.limit + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  });

  const hasMore = rows.length > query.limit;
  const page = hasMore ? rows.slice(0, query.limit) : rows;

  return {
    items: page.map((row) => serializeTranslation(row)),
    nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
    hasMore,
  };
}

export async function getTranslationOwner(id: string): Promise<string | null> {
  const row = await prisma.translation.findUnique({
    where: { id },
    select: { userId: true },
  });
  return row?.userId ?? null;
}

export async function deleteTranslationForUser(
  userId: string,
  id: string,
): Promise<boolean> {
  const result = await prisma.translation.deleteMany({
    where: { id, userId },
  });
  return result.count > 0;
}
