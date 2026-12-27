"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLocale } from "@/components/providers/locale-provider";
import { AUTO_LANGUAGE } from "@/lib/translation/language-registry";

export type PublicLanguage = {
  code: string;
  name: string;
  nativeName: string;
  burmeseName: string;
  bcp47: string;
};

export function languageDisplayName(
  language: PublicLanguage,
  locale: "my" | "en",
): string {
  return locale === "my" ? language.burmeseName : language.name;
}

export function LanguageSelect({
  id,
  label,
  value,
  onChange,
  languages,
  allowAuto = false,
  disabled = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  languages: readonly PublicLanguage[];
  allowAuto?: boolean;
  disabled?: boolean;
}) {
  const { locale, t } = useLocale();

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger id={id} className="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {allowAuto ? (
            <SelectItem value={AUTO_LANGUAGE}>{t.workspace.autoDetect}</SelectItem>
          ) : null}
          {languages.map((language) => (
            <SelectItem key={language.code} value={language.code}>
              {languageDisplayName(language, locale)} · {language.nativeName}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
