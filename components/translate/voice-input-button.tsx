"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiClientError, apiFetch, safeMessageForCode } from "@/components/shared/api-client";
import { useLocale } from "@/components/providers/locale-provider";
import type { LanguageCode } from "@/lib/translation/language-registry";
import {
  isBrowserSpeechRecognitionSupported,
  startBrowserSpeechRecognition,
} from "@/lib/voice/browser-speech-recognition";
import {
  audioMimeTypes,
  MAX_AUDIO_BYTES,
  MAX_RECORDING_MS,
  MIN_RECORDING_MS,
} from "@/lib/validation/voice";

type VoiceState = "idle" | "browser" | "recording" | "uploading";

type CloudSpeechResponse = {
  transcript: string;
  language: LanguageCode;
  engine: "google-v2";
};

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function pickMimeType(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  return (
    audioMimeTypes.find((type) => MediaRecorder.isTypeSupported(type)) ?? null
  );
}

function normalizeMimeType(value: string): string {
  return value.split(";")[0]?.trim().toLowerCase() ?? value;
}

/** Distinguish real permission denial from missing device, unsupported API, and recording failure. */
function getUserMediaErrorCode(error: unknown): string {
  const name = error instanceof Error ? error.name : "UnknownError";
  console.warn("[voice] getUserMedia failed", { name });
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "MICROPHONE_DENIED";
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
      return "MICROPHONE_NOT_FOUND";
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return "MICROPHONE_RECORDING_FAILED";
    case "NotSupportedError":
    case "SecurityError":
      return "SPEECH_UNSUPPORTED";
    default:
      return "MICROPHONE_RECORDING_FAILED";
  }
}

export function VoiceInputButton({
  language,
  onTranscript,
  disabled = false,
}: {
  language: LanguageCode;
  onTranscript: (text: string) => void;
  disabled?: boolean;
}) {
  const { locale, t } = useLocale();
  const [state, setState] = useState<VoiceState>("idle");
  const [interim, setInterim] = useState("");
  const cancelBrowserRef = useRef<(() => void) | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const stopCloudRef = useRef<(() => void) | null>(null);
  const cloudFallbackRef = useRef(false);

  useEffect(() => {
    return () => {
      cancelBrowserRef.current?.();
      stopCloudRef.current?.();
    };
  }, []);

  function reset() {
    cancelBrowserRef.current = null;
    stopCloudRef.current = null;
    cloudFallbackRef.current = false;
    setState("idle");
    setInterim("");
  }

  function startBrowser() {
    setState("browser");
    cancelBrowserRef.current = startBrowserSpeechRecognition({
      language,
      onInterim: (text) => setInterim(text),
      onFinal: (text) => {
        reset();
        onTranscript(text);
      },
      onError: (reason) => {
        reset();
        if (reason === "not-allowed" || reason === "audio-capture") {
          toast.error(safeMessageForCode("MICROPHONE_DENIED", locale));
          return;
        }
        if (reason === "aborted") return;
        if (reason === "service-not-allowed") {
          toast.error(safeMessageForCode("SPEECH_UNSUPPORTED", locale));
          return;
        }
        // Cloud recording must be triggered by a fresh user gesture (iOS Safari).
        // Ask the user to tap again; the next tap starts server transcription directly.
        cloudFallbackRef.current = true;
        toast.error(safeMessageForCode("SPEECH_RETRY_WITH_SERVER", locale));
      },
    });
  }

  async function startCloudRecording() {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      toast.error(safeMessageForCode("SPEECH_UNSUPPORTED", locale));
      return;
    }

    const mimeType = pickMimeType();
    if (!mimeType) {
      toast.error(safeMessageForCode("SPEECH_UNSUPPORTED", locale));
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      toast.error(safeMessageForCode(getUserMediaErrorCode(error), locale));
      return;
    }

    const chunks: Blob[] = [];
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, { mimeType });
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      toast.error(safeMessageForCode("SPEECH_UNSUPPORTED", locale));
      return;
    }

    const startedAt = Date.now();
    const timeoutRef: { current?: ReturnType<typeof setTimeout> } = {};
    const stopTracks = () => stream.getTracks().forEach((track) => track.stop());

    const cleanup = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      stopTracks();
      recorderRef.current = null;
      stopCloudRef.current = null;
    };

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };

    recorder.onstop = async () => {
      cleanup();
      const durationMs = Math.max(Date.now() - startedAt, MIN_RECORDING_MS);
      const blob = new Blob(chunks, { type: recorder.mimeType || mimeType });
      if (blob.size < 64 || blob.size > MAX_AUDIO_BYTES) {
        reset();
        toast.error(safeMessageForCode("MICROPHONE_RECORDING_FAILED", locale));
        return;
      }

      setState("uploading");
      try {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const rawMimeType = recorder.mimeType || mimeType;
        const result = await apiFetch<CloudSpeechResponse>("/api/speech/recognize", {
          method: "POST",
          body: JSON.stringify({
            language,
            audioBase64: toBase64(bytes),
            // Normalize codec params (e.g. "audio/webm;codecs=opus") to base MIME type.
            mimeType: normalizeMimeType(rawMimeType),
            durationMs: Math.min(durationMs, MAX_RECORDING_MS),
            sizeBytes: blob.size,
          }),
        });
        reset();
        onTranscript(result.transcript);
      } catch (error) {
        reset();
        const message =
          error instanceof ApiClientError ? error.message : safeMessageForCode("SPEECH_FAILED", locale);
        toast.error(message);
      }
    };

    recorder.onerror = () => {
      cleanup();
      reset();
      toast.error(safeMessageForCode("MICROPHONE_RECORDING_FAILED", locale));
    };

    recorderRef.current = recorder;
    stopCloudRef.current = () => {
      if (recorder.state !== "inactive") recorder.stop();
      else cleanup();
    };

    setState("recording");
    timeoutRef.current = setTimeout(() => {
      if (recorder.state !== "inactive") recorder.stop();
    }, MAX_RECORDING_MS);
    try {
      recorder.start(250);
    } catch {
      cleanup();
      reset();
      toast.error(safeMessageForCode("MICROPHONE_RECORDING_FAILED", locale));
    }
  }

  function handleClick() {
    if (state !== "idle") {
      cancelBrowserRef.current?.();
      stopCloudRef.current?.();
      reset();
      return;
    }
    if (cloudFallbackRef.current) {
      cloudFallbackRef.current = false;
      void startCloudRecording();
      return;
    }
    if (isBrowserSpeechRecognitionSupported()) {
      startBrowser();
    } else {
      void startCloudRecording();
    }
  }

  const busy = state !== "idle";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant={busy ? "destructive" : "outline"}
        size="sm"
        disabled={disabled}
        onClick={handleClick}
        aria-label={busy ? t.workspace.micStop : t.workspace.micStart}
      >
        {busy ? <MicOff className="size-4" /> : <Mic className="size-4" />}
        <span>{busy ? t.workspace.micStop : t.workspace.micStart}</span>
      </Button>
      {state === "browser" || state === "recording" ? (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Square className="size-2 fill-current text-destructive" />
          {t.workspace.recording}
        </span>
      ) : null}
      {state === "uploading" ? (
        <span className="text-xs text-muted-foreground">{t.workspace.transcribing}</span>
      ) : null}
      {interim ? (
        <span className="text-xs italic text-muted-foreground">{interim}</span>
      ) : null}
    </div>
  );
}
