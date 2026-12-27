import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_LOCALE,
  dictionaries,
  getDictionary,
  getErrorMessageForLocale,
  isLocale,
  LOCALES,
} from "@/lib/i18n";
import { en } from "@/lib/i18n/en";
import { my } from "@/lib/i18n/my";
import { ErrorCodes } from "@/lib/error_code";
import {
  createLoginFormSchema,
  createRegisterFormSchema,
  createSettingsFormSchema,
  createTranslationFormSchema,
} from "@/lib/validation/client-schemas";

function leafKeys(value: unknown, prefix = ""): string[] {
  if (typeof value === "string") return [prefix];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) =>
      leafKeys(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [];
}

const MYANMAR_CHAR = /[\u1000-\u109F]/;

test("Burmese and English dictionaries have identical key structure", () => {
  assert.equal(DEFAULT_LOCALE, "my");
  assert.deepEqual([...LOCALES], ["my", "en"]);
  const myKeys = leafKeys(my).sort();
  const enKeys = leafKeys(en).sort();
  assert.deepEqual(enKeys, myKeys);
  assert.ok(myKeys.length > 100, "dictionary should cover the full interface");
});

test("locale helpers validate input and resolve dictionaries", () => {
  assert.equal(isLocale("my"), true);
  assert.equal(isLocale("en"), true);
  assert.equal(isLocale("fr"), false);
  assert.equal(isLocale(null), false);
  assert.equal(getDictionary("my"), dictionaries.my);
  assert.equal(getDictionary("en"), dictionaries.en);
});

test("every server error code has a message in both languages", () => {
  const codes = Object.keys(ErrorCodes);
  for (const code of codes) {
    const burmese = getErrorMessageForLocale("my", code);
    const english = getErrorMessageForLocale("en", code);
    if (code !== "INTERNAL_ERROR") {
      assert.notEqual(burmese, getErrorMessageForLocale("my", "INTERNAL_ERROR"));
      assert.notEqual(english, getErrorMessageForLocale("en", "INTERNAL_ERROR"));
    }
    assert.equal(burmese, ErrorCodes[code as keyof typeof ErrorCodes].message);
    assert.match(burmese, MYANMAR_CHAR);
    assert.doesNotMatch(english, MYANMAR_CHAR);
  }
  assert.equal(
    getErrorMessageForLocale("en", "UNKNOWN_CODE"),
    dictionaries.en.errors.INTERNAL_ERROR,
  );
});

test("all English UI strings are free of Burmese script", () => {
  for (const key of leafKeys(en)) {
    const value = key.split(".").reduce<unknown>((acc, part) => {
      if (acc && typeof acc === "object") {
        return (acc as Record<string, unknown>)[part];
      }
      return undefined;
    }, en);
    assert.equal(typeof value, "string");
    // Names of languages in their native script are intentionally excluded.
    if (!key.startsWith("nav.language") && !key.endsWith("brand")) {
      assert.doesNotMatch(value as string, MYANMAR_CHAR, `English key ${key}`);
    }
  }
});

test("client form validation messages follow the active locale", () => {
  const myTranslation = createTranslationFormSchema(dictionaries.my).safeParse({
    sourceText: "",
    sourceLanguage: "auto",
    targetLanguage: "my",
  });
  const enTranslation = createTranslationFormSchema(dictionaries.en).safeParse({
    sourceText: "",
    sourceLanguage: "auto",
    targetLanguage: "my",
  });
  assert.equal(myTranslation.success, false);
  assert.equal(enTranslation.success, false);
  if (!myTranslation.success) {
    assert.equal(myTranslation.error.issues[0].message, dictionaries.my.validation.sourceRequired);
  }
  if (!enTranslation.success) {
    assert.equal(enTranslation.error.issues[0].message, dictionaries.en.validation.sourceRequired);
  }

  const enLogin = createLoginFormSchema(dictionaries.en).safeParse({
    email: "not-an-email",
    password: "secret",
  });
  assert.equal(enLogin.success, false);
  if (!enLogin.success) {
    assert.equal(enLogin.error.issues[0].message, dictionaries.en.validation.invalidEmail);
  }

  const enRegister = createRegisterFormSchema(dictionaries.en).safeParse({
    name: "A",
    email: "a@example.com",
    password: "short",
  });
  assert.equal(enRegister.success, false);
  if (!enRegister.success) {
    assert.equal(enRegister.error.issues[0].message, dictionaries.en.validation.nameTooShort);
  }

  const enSettings = createSettingsFormSchema(dictionaries.en).safeParse({
    defaultSourceLanguage: "en",
    defaultTargetLanguage: "en",
    themePreference: "system",
  });
  assert.equal(enSettings.success, false);
  if (!enSettings.success) {
    assert.equal(enSettings.error.issues[0].message, dictionaries.en.validation.sameLanguage);
  }
});
