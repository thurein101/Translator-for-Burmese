"use client";

import { ArrowRight, Star, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CopyButton } from "@/components/shared/copy-button";
import { SpeakButton } from "@/components/shared/speak-button";
import { useLocale } from "@/components/providers/locale-provider";
import {
  AUTO_LANGUAGE,
  isLanguageCode,
} from "@/lib/translation/language-registry";
import { formatRelativeTime } from "@/lib/utils";

export type TranslationCardItem = {
  id: string;
  sourceText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  isFavorite?: boolean;
  createdAt?: string;
};

function languageLabel(
  code: string,
  names: Record<string, string>,
  autoLabel: string,
): string {
  if (code === AUTO_LANGUAGE) return autoLabel;
  return names[code] ?? code;
}

export function TranslationCard({
  item,
  languageNames,
  onUse,
  onFavorite,
  onUnfavorite,
  onDelete,
  busy = false,
}: {
  item: TranslationCardItem;
  languageNames: Record<string, string>;
  onUse?: (item: TranslationCardItem) => void;
  onFavorite?: (item: TranslationCardItem) => void;
  onUnfavorite?: (item: TranslationCardItem) => void;
  onDelete?: (item: TranslationCardItem) => void;
  busy?: boolean;
}) {
  const { locale, t } = useLocale();
  return (
    <Card className="transition-[box-shadow,border-color] duration-200 hover:border-foreground/20 hover:shadow-[var(--shadow-button-hover)]">
      <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="secondary">
            {languageLabel(item.sourceLanguage, languageNames, t.workspace.autoDetect)}
          </Badge>
          <ArrowRight className="size-3" aria-hidden="true" />
          <Badge variant="outline">
            {languageLabel(item.targetLanguage, languageNames, t.workspace.autoDetect)}
          </Badge>
          {item.createdAt ? (
            <span className="ms-auto">{formatRelativeTime(item.createdAt, locale)}</span>
          ) : null}
        </div>

        <p className="whitespace-pre-wrap break-words text-sm">{item.sourceText}</p>
        <p className="whitespace-pre-wrap break-words text-base font-medium">
          {item.translatedText}
        </p>

        <div className="flex flex-wrap items-center gap-1 border-t pt-2">
          <CopyButton text={item.translatedText} />
          {isLanguageCode(item.targetLanguage) ? (
            <SpeakButton text={item.translatedText} language={item.targetLanguage} />
          ) : null}
          {onUse ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onUse(item)}
            >
              {t.workspace.translate}
            </Button>
          ) : null}
          <div className="ms-auto flex items-center gap-1">
            {item.isFavorite && onUnfavorite ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => onUnfavorite(item)}
                aria-label={t.workspace.unfavorite}
              >
                <Star className="size-4 fill-current" />
              </Button>
            ) : null}
            {!item.isFavorite && onFavorite ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => onFavorite(item)}
                aria-label={t.workspace.favorite}
              >
                <Star className="size-4" />
              </Button>
            ) : null}
            {onDelete ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => onDelete(item)}
                aria-label={t.common.delete}
              >
                <Trash2 className="size-4" />
              </Button>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
