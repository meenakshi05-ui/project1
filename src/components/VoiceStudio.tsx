import { ChangeEvent, useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Mic, MicOff, Send, Volume2, VolumeX, X } from "lucide-react";
import { LANGUAGE_OPTIONS, TranslationPack } from "../i18n";
import {
  LanguageCode,
  VastuFormConfig,
  VoiceCommandResponse,
} from "../types";
import { UploadedAsset, processUploadedFile } from "../utils/imageUpload";

interface VoiceStudioProps {
  open: boolean;
  onClose: () => void;
  t: TranslationPack;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  config: VastuFormConfig;
  onCommandResult: (result: VoiceCommandResponse) => void;
}

export function VoiceStudio({
  open,
  onClose,
  t,
  language,
  onLanguageChange,
  config,
  onCommandResult,
}: VoiceStudioProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [textInput, setTextInput] = useState("");
  const [lastTranscript, setLastTranscript] = useState("");
  const [lastReply, setLastReply] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [attachedPhoto, setAttachedPhoto] = useState<UploadedAsset | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
      }
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  const stopAudioPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setIsSpeaking(false);
  };

  const speakReply = async (replyText: string, langCode: LanguageCode) => {
    if (!autoSpeak || !replyText.trim()) return;
    stopAudioPlayback();
    try {
      setIsSpeaking(true);
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: replyText, language: langCode }),
      });
      const data = await res.json();
      if (!res.ok || !data.audioBase64) {
        setIsSpeaking(false);
        return;
      }
      const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setIsSpeaking(false);
      audio.onerror = () => setIsSpeaking(false);
      await audio.play();
    } catch {
      setIsSpeaking(false);
    }
  };

  const sendCommand = async (payload: {
    transcript?: string;
    audioBase64?: string;
    mimeType?: string;
    imageDataUrl?: string;
  }) => {
    setErrorMsg("");
    setIsProcessing(true);
    try {
      const photoUrl = payload.imageDataUrl ?? attachedPhoto?.dataUrl;
      const res = await fetch("/api/voice-command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          imageDataUrl: photoUrl || undefined,
          currentConfig: config,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not process voice command.");
      }

      const cmd = data as VoiceCommandResponse;
      setLastTranscript(cmd.transcript);
      setLastReply(cmd.reply);
      if (photoUrl) setAttachedPhoto(null);
      onCommandResult(cmd);

      const nextLang = cmd.updates?.language || language;
      void speakReply(cmd.reply, nextLang);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Voice command failed. Please try again."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const startRecording = async () => {
    setErrorMsg("");
    stopAudioPlayback();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg(t.voice.micError);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        stream.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
        if (blob.size < 200) return;

        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === "string") {
            const base64 = reader.result.split(",")[1];
            const cleanMime = (recorder.mimeType || "audio/webm").split(";")[0];
            void sendCommand({ audioBase64: base64, mimeType: cleanMime });
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setErrorMsg(t.voice.micError);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handlePhotoPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErrorMsg("");
    try {
      const asset = await processUploadedFile(file, false);
      setAttachedPhoto(asset);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not attach photo.");
    }
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = textInput.trim();
    if ((!val && !attachedPhoto) || isProcessing) return;
    setTextInput("");
    void sendCommand({
      transcript: val || undefined,
      imageDataUrl: attachedPhoto?.dataUrl,
    });
  };

  const activeLangLabel =
    LANGUAGE_OPTIONS.find((l) => l.code === language)?.nativeLabel || "English";

  if (!open) return null;

  return (
    <div className="fixed bottom-5 right-5 z-40 w-[348px] max-w-[calc(100vw-2rem)] bg-surface border border-line rounded-2xl shadow-[0_18px_48px_rgba(29,33,30,0.18)] overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-line flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink leading-tight">
            {t.voice.title}
          </h3>
          <p className="text-[11px] text-ink-muted mt-0.5 leading-snug">
            {t.voice.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            stopRecording();
            stopAudioPlayback();
            onClose();
          }}
          className="text-ink-muted hover:text-ink p-1 cursor-pointer"
          aria-label={t.voice.close}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4">
        {/* Big Mic Control */}
        <div className="flex flex-col items-center text-center">
          <button
            type="button"
            disabled={isProcessing}
            onClick={isRecording ? stopRecording : startRecording}
            className={`w-16 h-16 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              isRecording
                ? "bg-alert text-white"
                : isProcessing
                  ? "bg-surface-muted text-ink-muted"
                  : "bg-accent hover:bg-accent-hover text-white"
            }`}
            aria-label={isRecording ? t.voice.stopListening : t.voice.startListening}
          >
            {isProcessing ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : isRecording ? (
              <MicOff className="w-6 h-6" />
            ) : (
              <Mic className="w-6 h-6" />
            )}
          </button>
          <p className="text-xs font-medium text-ink mt-2.5">
            {isProcessing
              ? t.voice.processing
              : isRecording
                ? `${t.voice.listeningIn}: ${activeLangLabel}`
                : isSpeaking
                  ? `${t.voice.speaking} (${activeLangLabel})`
                  : t.voice.startListening}
          </p>
          <div className="flex items-center gap-2.5 mt-2 text-[11px] text-ink-muted">
            <label className="inline-flex items-center gap-1.5">
              <span>{t.voice.audioLangLabel}:</span>
              <select
                aria-label={t.voice.audioLangLabel}
                value={language}
                onChange={(e) => {
                  stopAudioPlayback();
                  onLanguageChange(e.target.value as LanguageCode);
                }}
                className="h-7 px-2 rounded-md border border-line bg-white text-[11px] font-medium text-ink focus:outline-none focus:border-accent cursor-pointer"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeLabel}
                  </option>
                ))}
              </select>
            </label>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => {
                if (autoSpeak) stopAudioPlayback();
                setAutoSpeak((prev) => !prev);
              }}
              className="inline-flex items-center gap-1 hover:text-ink cursor-pointer whitespace-nowrap"
            >
              {autoSpeak ? (
                <Volume2 className="w-3 h-3 text-accent" />
              ) : (
                <VolumeX className="w-3 h-3" />
              )}
              {t.voice.autoSpeak}
            </button>
          </div>
        </div>

        {/* Last Conversation Exchange */}
        {(lastTranscript || lastReply) && (
          <div className="bg-canvas/70 border border-line rounded-xl p-3 space-y-2 text-xs">
            {lastTranscript && (
              <div>
                <p className="text-[10px] font-medium text-ink-muted">
                  {t.voice.heardLabel}
                </p>
                <p className="text-ink mt-0.5 leading-snug">{lastTranscript}</p>
              </div>
            )}
            {lastReply && (
              <div className="pt-2 border-t border-line">
                <p className="text-[10px] font-medium text-accent">
                  {t.voice.assistantLabel}
                </p>
                <p className="text-ink mt-0.5 leading-snug">{lastReply}</p>
              </div>
            )}
          </div>
        )}

        {errorMsg && <p className="text-xs text-alert leading-snug">{errorMsg}</p>}

        {/* Quick Examples */}
        <div>
          <p className="text-[11px] font-medium text-ink-muted mb-1.5">
            {t.voice.examplesLabel}
          </p>
          <div className="space-y-1">
            {t.voice.examples.map((ex) => (
              <button
                key={ex}
                type="button"
                disabled={isProcessing}
                onClick={() => void sendCommand({ transcript: ex })}
                className="w-full text-left text-[11px] text-ink-muted hover:text-ink hover:bg-canvas px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer truncate"
              >
                “{ex}”
              </button>
            ))}
          </div>
        </div>

        {/* Text + Photo Command Input */}
        <div className="pt-2 border-t border-line space-y-2">
          {attachedPhoto && (
            <div className="flex items-center justify-between gap-2 bg-canvas border border-line rounded-lg px-2.5 py-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={attachedPhoto.dataUrl}
                  alt={attachedPhoto.name}
                  className="w-8 h-8 rounded object-cover shrink-0 border border-line"
                />
                <span className="text-[11px] text-ink truncate">
                  {attachedPhoto.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAttachedPhoto(null)}
                className="text-ink-muted hover:text-alert cursor-pointer shrink-0"
                aria-label="Remove photo"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*,.heic,.heif,.jpg,.jpeg,.png,.webp,.bmp"
            className="sr-only"
            onChange={(e) => void handlePhotoPick(e)}
          />

          <form onSubmit={handleTextSubmit} className="flex gap-1.5">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => photoInputRef.current?.click()}
              className="h-9 px-2.5 rounded-lg border border-line bg-white hover:border-accent text-ink-muted hover:text-accent inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              aria-label="Attach Photo"
              title="Attach Photo"
            >
              <ImagePlus className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              onPaste={(e) => {
                const items = e.clipboardData?.items;
                if (!items) return;
                for (let i = 0; i < items.length; i++) {
                  if (items[i].type.startsWith("image/")) {
                    const blob = items[i].getAsFile();
                    if (blob) {
                      void processUploadedFile(blob, false)
                        .then(setAttachedPhoto)
                        .catch(() => {});
                    }
                    break;
                  }
                }
              }}
              placeholder={t.voice.typePlaceholder}
              disabled={isProcessing}
              className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-line bg-white text-xs text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={isProcessing || (!textInput.trim() && !attachedPhoto)}
              className="h-9 px-3 rounded-lg bg-ink hover:bg-ink/90 disabled:opacity-45 text-white text-xs inline-flex items-center justify-center cursor-pointer shrink-0"
              aria-label={t.voice.send}
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
