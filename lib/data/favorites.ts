import { prisma } from "@/lib/prisma";
import { buildTranslationHash, type TranslationItem } from "@/lib/data/translations";
import type { FavoriteCreateInput } from "@/lib/validation/favorites";
import type { HistoryQuery } from "@/lib/validation/translation";

export type FavoriteItem = TranslationItem & {
  favoriteId: string;
  favoritedAt: string;
};

/** Creates or reuses the user's translation, then ensures a favorite exists. */
export async function addFavoriteForUser(
  userId: string,
  record: FavoriteCreateInput,
): Promise<FavoriteItem> {
  return prisma.$transaction(async (tx) => {
    const contentHash = buildTranslationHash(record);
    const existing = await tx.translation.findFirst({
      where: { userId, contentHash },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });

    const translation = existing
      ? await tx.translation.update({
          where: { id: existing.id },
          data: {
            translatedText: record.translatedText,
            detectedLanguage: record.detectedLanguage ?? null,
            provider: record.provider,
            inputType: record.inputType,
          },
        })
      : await tx.translation.create({
          data: {
            userId,
            sourceText: record.sourceText,
            translatedText: record.translatedText,
            sourceLanguage: record.sourceLanguage,
            targetLanguage: record.targetLanguage,
            detectedLanguage: record.detectedLanguage ?? null,
            provider: record.provider,
            inputType: record.inputType,
            contentHash,
          },
        });

    const favorite = await tx.favorite.upsert({
      where: {
        userId_translationId: { userId, translationId: translation.id },
      },
      create: { userId, translationId: translation.id },
      update: {},
    });

    return {
      id: translation.id,
      sourceText: translation.sourceText,
      translatedText: translation.translatedText,
      sourceLanguage: translation.sourceLanguage,
      targetLanguage: translation.targetLanguage,
      detectedLanguage: translation.detectedLanguage,
      provider: translation.provider,
      inputType: translation.inputType,
      createdAt: translation.createdAt.toISOString(),
      isFavorite: true,
      favoriteId: favorite.id,
      favoritedAt: favorite.createdAt.toISOString(),
    };
  });
}

export async function removeFavoriteForUser(
  userId: string,
  translationId: string,
): Promise<boolean> {
  const result = await prisma.favorite.deleteMany({
    where: { userId, translationId },
  });
  return result.count > 0;
}

export async function listFavoritesForUser(
  userId: string,
  query: HistoryQuery,
): Promise<{ items: FavoriteItem[]; nextCursor: string | null; hasMore: boolean }> {
  const rows = await prisma.favorite.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: query.limit + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    include: { translation: true },
  });

  const hasMore = rows.length > query.limit;
  const page = hasMore ? rows.slice(0, query.limit) : rows;

  return {
    items: page.map(({ id: favoriteId, createdAt, translation }) => ({
      id: translation.id,
      sourceText: translation.sourceText,
      translatedText: translation.translatedText,
      sourceLanguage: translation.sourceLanguage,
      targetLanguage: translation.targetLanguage,
      detectedLanguage: translation.detectedLanguage,
      provider: translation.provider,
      inputType: translation.inputType,
      createdAt: translation.createdAt.toISOString(),
      isFavorite: true,
      favoriteId,
      favoritedAt: createdAt.toISOString(),
    })),
    nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
    hasMore,
  };
}
