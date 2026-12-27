import { z } from "zod";
import { translationRecordSchema } from "./translation";

export const favoriteCreateSchema = translationRecordSchema;

export const favoriteDeleteSchema = z.object({
  translationId: z.string().min(1).max(64),
});

export type FavoriteCreateInput = z.infer<typeof favoriteCreateSchema>;
export type FavoriteDeleteInput = z.infer<typeof favoriteDeleteSchema>;
