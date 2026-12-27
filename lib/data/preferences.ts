import { prisma } from "@/lib/prisma";
import type { PreferencesInput } from "@/lib/validation/preferences";

export type UserPreferences = PreferencesInput;

const DEFAULTS: UserPreferences = {
  defaultSourceLanguage: "auto",
  defaultTargetLanguage: "my",
  interfaceLanguage: "my",
  themePreference: "system",
};

export async function getUserPreferences(userId: string): Promise<UserPreferences> {
  const row = await prisma.userPreference.findUnique({
    where: { userId },
    select: {
      defaultSourceLanguage: true,
      defaultTargetLanguage: true,
      interfaceLanguage: true,
      themePreference: true,
    },
  });

  if (!row) return DEFAULTS;

  return {
    defaultSourceLanguage: row.defaultSourceLanguage as PreferencesInput["defaultSourceLanguage"],
    defaultTargetLanguage: row.defaultTargetLanguage as PreferencesInput["defaultTargetLanguage"],
    interfaceLanguage: row.interfaceLanguage as PreferencesInput["interfaceLanguage"],
    themePreference: row.themePreference as PreferencesInput["themePreference"],
  };
}

export async function saveUserPreferences(
  userId: string,
  input: PreferencesInput,
): Promise<UserPreferences> {
  await prisma.userPreference.upsert({
    where: { userId },
    create: { userId, ...input },
    update: input,
  });
  return input;
}
