"use client";

import { useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { safeMessageForCode } from "@/components/shared/api-client";
import { useLocale } from "@/components/providers/locale-provider";
import type { LanguageCode } from "@/lib/translation/language-registry";
import {
  speakText,
  stopSpeaking,
} from "@/lib/voice/browser-speech-synthesis";

export function SpeakButton({
  text,
  language,
}: {
  text: string;
  language: string;
}) {
  const { locale, t } = useLocale();
  const [speaking, setSpeaking] = useState(false);

  async function handleSpeak() {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const ok = await speakText(text, language as LanguageCode, () => setSpeaking(false));
    if (!ok) {
      toast.error(safeMessageForCode("TTS_UNSUPPORTED", locale));
      return;
    }
    setSpeaking(true);
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleSpeak}
      disabled={!text}
      aria-label={speaking ? t.workspace.stop : t.workspace.listen}
    >
      {speaking ? <Square className="size-4" /> : <Volume2 className="size-4" />}
      <span className="sr-only">{speaking ? t.workspace.stop : t.workspace.listen}</span>
    </Button>
  );
}
