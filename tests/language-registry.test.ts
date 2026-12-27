import assert from "node:assert/strict";
import test from "node:test";
import {
  AUTO_LANGUAGE,
  getLanguage,
  getPublicLanguages,
  isLanguageCode,
  isSourceLanguageCode,
  LANGUAGES,
  LANGUAGE_CODES,
} from "@/lib/translation/language-registry";

test("registry contains exactly the six supported languages", () => {
  assert.deepEqual([...LANGUAGE_CODES], ["my", "en", "th", "vi", "ko", "ja"]);
  assert.equal(LANGUAGES.length, 6);
  for (const language of LANGUAGES) {
    assert.match(language.bcp47, /^[a-z]{2,3}-[A-Z]{2}$/);
    assert.match(language.speechCode, /^[a-z]{2,3}-[A-Z]{2}$/);
    assert.ok(language.burmeseName.length > 0);
  }
});

test("language predicates and lookup handle auto and unknown codes", () => {
  assert.equal(isLanguageCode("my"), true);
  assert.equal(isLanguageCode(AUTO_LANGUAGE), false);
  assert.equal(isLanguageCode("zz"), false);
  assert.equal(isSourceLanguageCode(AUTO_LANGUAGE), true);
  assert.equal(isSourceLanguageCode("ja"), true);
  assert.equal(isSourceLanguageCode("zz"), false);
  assert.equal(getLanguage("en").speechCode, "en-US");
  assert.equal(getLanguage("my").bcp47, "my-MM");
  assert.throws(() => getLanguage("zz" as "my"));
});

test("public language payload excludes internal speechCode", () => {
  const publicLanguages = getPublicLanguages();
  assert.equal(publicLanguages.length, 6);
  for (const entry of publicLanguages) {
    assert.equal("speechCode" in entry, false);
    assert.ok("bcp47" in entry);
  }
});
