import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Loader2,
  Printer,
  Square,
  Volume2,
} from "lucide-react";
import { LANGUAGE_OPTIONS, TranslationPack } from "../i18n";
import { LanguageCode, VastuFormConfig, VastuReport, VastuStatus } from "../types";

interface VastuReportViewProps {
  t: TranslationPack;
  language: LanguageCode;
  reportLanguage: LanguageCode;
  config: VastuFormConfig;
  report: VastuReport | null;
  isGenerating: boolean;
  isTranslating?: boolean;
  translateError?: string;
  onRetryTranslate?: () => void;
  onGenerate: () => void;
  onInspectRoomIn3D: (roomId: string) => void;
  onOpen3D: () => void;
}

function StatusBadge({ status, t }: { status: VastuStatus; t: TranslationPack }) {
  if (status === "ideal") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-ideal whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" />
        {t.viewer.ideal}
      </span>
    );
  }
  if (status === "attention") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-alert whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5" />
        {t.viewer.attention}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-warn whitespace-nowrap">
      {t.viewer.neutral}
    </span>
  );
}

export function VastuReportView({
  t,
  language,
  reportLanguage,
  config,
  report,
  isGenerating,
  isTranslating = false,
  translateError = "",
  onRetryTranslate,
  onGenerate,
  onInspectRoomIn3D,
  onOpen3D,
}: VastuReportViewProps) {
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioError, setAudioError] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsCacheRef = useRef<Map<string, { audioBase64: string; mimeType: string }>>(new Map());

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setAudioPlaying(false);
  };

  useEffect(() => {
    stopAudio();
  }, [language]);

  const handleSpeakSummary = async () => {
    if (audioPlaying) {
      stopAudio();
      return;
    }
    if (!report?.voiceSummary) return;

    setAudioError("");
    const cacheKey = `${language}|${reportLanguage}|${report.voiceSummary}`;
    const playFromBase64 = async (audioBase64: string, mimeType: string) => {
      const audio = new Audio(`data:${mimeType || "audio/wav"};base64,${audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setAudioPlaying(false);
      audio.onerror = () => {
        setAudioPlaying(false);
        setAudioError("Audio playback failed.");
      };
      await audio.play();
      setAudioPlaying(true);
    };

    const cached = ttsCacheRef.current.get(cacheKey);
    if (cached) {
      try {
        await playFromBase64(cached.audioBase64, cached.mimeType);
      } catch {
        setAudioError("Audio playback failed.");
      }
      return;
    }

    setAudioLoading(true);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: report.voiceSummary,
          language,
          sourceLanguage: reportLanguage === language ? undefined : reportLanguage,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || "Unable to generate audio summary.");
      }

      const mimeType = data.mimeType || "audio/wav";
      ttsCacheRef.current.set(cacheKey, { audioBase64: data.audioBase64, mimeType });
      await playFromBase64(data.audioBase64, mimeType);
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : "Audio generation failed.");
    } finally {
      setAudioLoading(false);
    }
  };

  if (isGenerating) {
    return (
      <div className="h-full flex items-center justify-center bg-canvas p-8">
        <div className="text-center max-w-sm">
          <Loader2 className="w-8 h-8 text-accent animate-spin mx-auto mb-3" />
          <h2 className="font-display text-xl font-semibold text-ink">
            {t.form.generatingReport}
          </h2>
          <p className="text-sm text-ink-muted mt-1.5">
            {config.length}′ × {config.width}′ · {t.directions[config.mainDoorDirection]} ·{" "}
            {t.styles[config.style]}
          </p>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="h-full flex items-center justify-center bg-canvas p-8">
        <div className="max-w-md text-center">
          <h2 className="font-display text-2xl font-semibold text-ink mb-2">
            {t.report.emptyTitle}
          </h2>
          <p className="text-sm text-ink-muted leading-relaxed mb-6">
            {t.report.emptySubtitle}
          </p>
          <button
            type="button"
            onClick={onGenerate}
            className="h-11 px-6 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {t.report.emptyCta}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto arch-scroll bg-canvas">
      <div className="max-w-4xl mx-auto px-6 sm:px-10 py-8 space-y-8">
        {/* Translating Banner when language switches */}
        {isTranslating && (
          <div className="bg-accent-soft border border-accent/30 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-accent font-medium">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>
              Translating report & voiceover into{" "}
              {LANGUAGE_OPTIONS.find((l) => l.code === language)?.nativeLabel || language}...
            </span>
          </div>
        )}

        {/* Translation error notice with manual retry */}
        {!isTranslating && translateError && (
          <div className="bg-alert-soft border border-alert/25 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-alert">
            <span>{translateError}</span>
            {onRetryTranslate && (
              <button
                type="button"
                onClick={onRetryTranslate}
                className="px-3 py-1 rounded-md border border-alert/40 bg-white hover:bg-canvas text-alert font-medium cursor-pointer whitespace-nowrap"
              >
                Retry translation
              </button>
            )}
          </div>
        )}

        {/* Header Dossier Block */}
        <div className="bg-surface border border-line rounded-2xl p-6 sm:p-8 shadow-[0_4px_20px_rgba(29,33,30,0.04)]">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-mono text-ink-muted mb-2 tabular-nums">
                Step 3 of 3 · {config.customHomeType || t.homeTypes[config.homeType]} ·{" "}
                {config.length}′ × {config.width}′ · {t.directions[config.mainDoorDirection]} ·{" "}
                {LANGUAGE_OPTIONS.find((l) => l.code === reportLanguage)?.nativeLabel || "English"}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink leading-tight">
                {report.headline}
              </h2>
              <p className="text-sm text-ink-muted leading-relaxed mt-3 max-w-2xl">
                {report.summary}
              </p>
            </div>

            <div className="shrink-0 sm:text-right border-t sm:border-t-0 sm:border-l border-line pt-4 sm:pt-0 sm:pl-6">
              <p className="text-xs font-medium text-ink-muted mb-1">
                {t.report.alignmentScore}
              </p>
              <p className="font-mono text-4xl font-semibold text-accent tabular-nums">
                {report.overallScore}
                <span className="text-base font-normal text-ink-muted">/100</span>
              </p>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-line flex flex-wrap items-center gap-3 no-print">
            <button
              type="button"
              onClick={handleSpeakSummary}
              disabled={audioLoading}
              className="h-9 px-4 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-65 text-white text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {audioLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : audioPlaying ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              {audioLoading
                ? t.report.generatingAudio
                : audioPlaying
                  ? t.report.stopAudio
                  : `${t.report.listenSummary} (${LANGUAGE_OPTIONS.find((l) => l.code === language)?.nativeLabel || "English"})`}
            </button>

            <button
              type="button"
              onClick={onOpen3D}
              className="h-9 px-4 rounded-lg bg-surface-muted hover:bg-line text-ink text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Box className="w-3.5 h-3.5" />
              {t.report.viewIn3d}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-4 rounded-lg border border-line bg-white hover:bg-canvas text-ink text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              {t.report.printReport}
            </button>
          </div>
          {audioError && <p className="text-xs text-alert mt-3">{audioError}</p>}
        </div>

        {/* Key Spatial Diagnostics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-surface border border-line rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-xs font-semibold text-ink">
                {t.report.entranceSection}
              </h3>
              <StatusBadge status={report.entranceAnalysis?.status || "neutral"} t={t} />
            </div>
            <p className="text-sm font-semibold text-ink mb-1">
              {report.entranceAnalysis?.title || ""}
            </p>
            <p className="text-xs text-ink-muted leading-relaxed">
              {report.entranceAnalysis?.detail || ""}
            </p>
          </div>

          <div className="bg-surface border border-line rounded-xl p-5">
            <h3 className="text-xs font-semibold text-ink mb-2">
              {t.report.windowsSection}
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              {report.windowsAnalysis}
            </p>
          </div>

          <div className="bg-surface border border-line rounded-xl p-5">
            <h3 className="text-xs font-semibold text-ink mb-2">
              {t.report.proportionSection}
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              {report.dimensionRatioNote}
            </p>
          </div>
        </div>

        {/* Five Elements Balance */}
        <section className="bg-surface border border-line rounded-xl p-6">
          <h3 className="font-display text-lg font-semibold text-ink mb-4">
            {t.report.elementsSection}
          </h3>
          <div className="divide-y divide-line">
            {report.elements.map((el, i) => (
              <div
                key={`${el.element}-${i}`}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="sm:w-1/3">
                  <span className="text-sm font-semibold text-ink">{el.element}</span>
                  <span className="mx-2 text-line">·</span>
                  <span className="text-xs font-mono text-ink-muted">{el.direction}</span>
                </div>
                <p className="text-xs text-ink-muted sm:flex-1 leading-relaxed">
                  {el.note}
                </p>
                <div className="sm:w-28 sm:text-right shrink-0">
                  <StatusBadge status={el.balance} t={t} />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Room-by-Room 3D Plan Table */}
        <section className="bg-surface border border-line rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-line">
            <h3 className="font-display text-lg font-semibold text-ink">
              {t.report.roomPlanSection}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-canvas/70 border-b border-line text-ink-muted">
                <tr>
                  <th className="py-3 px-6 font-medium">Room</th>
                  <th className="py-3 px-3 font-medium">Zone</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-3 font-medium">Guidance</th>
                  <th className="py-3 px-6 font-medium text-right no-print">3D</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {report.rooms.map((rm) => (
                  <tr key={rm.id} className="hover:bg-canvas/40 transition-colors">
                    <td className="py-3.5 px-6 align-top">
                      <p className="font-semibold text-ink">{rm.name}</p>
                      <p className="text-[11px] font-mono text-ink-muted tabular-nums mt-0.5">
                        {rm.floor === 0 ? t.report.floorGround : t.report.floorFirst} ·{" "}
                        {Math.round(rm.w * config.width)}′ ×{" "}
                        {Math.round(rm.d * config.length)}′
                      </p>
                    </td>
                    <td className="py-3.5 px-3 align-top font-mono font-medium text-ink">
                      {rm.directionZone}
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <StatusBadge status={rm.status} t={t} />
                    </td>
                    <td className="py-3.5 px-3 align-top text-ink-muted leading-relaxed max-w-md">
                      <p className="text-ink">{rm.vastuNote}</p>
                      <p className="mt-1 text-[11px]">{rm.remedy}</p>
                    </td>
                    <td className="py-3.5 px-6 align-top text-right no-print">
                      <button
                        type="button"
                        onClick={() => onInspectRoomIn3D(rm.id)}
                        className="text-accent hover:text-accent-hover font-medium whitespace-nowrap cursor-pointer"
                      >
                        {t.viewer.iso} →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Practical Remedies */}
        <section className="bg-surface border border-line rounded-xl p-6">
          <h3 className="font-display text-lg font-semibold text-ink mb-4">
            {t.report.remediesSection}
          </h3>
          <div className="space-y-4">
            {report.remedies.map((rem, idx) => (
              <div key={`${rem.title}-${idx}`} className="pb-4 last:pb-0 border-b last:border-b-0 border-line">
                <div className="flex flex-wrap items-baseline gap-2 mb-1">
                  <span className="text-sm font-semibold text-ink">{rem.title}</span>
                  <span className="text-[11px] text-ink-muted">·</span>
                  <span
                    className={`text-[11px] font-medium ${
                      rem.priority === "high"
                        ? "text-alert"
                        : rem.priority === "medium"
                          ? "text-warn"
                          : "text-ink-muted"
                    }`}
                  >
                    {rem.priority === "high"
                      ? t.report.priorityHigh
                      : rem.priority === "medium"
                        ? t.report.priorityMedium
                        : t.report.priorityLow}
                  </span>
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  {rem.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Interior Style Recommendations */}
        <section className="bg-surface border border-line rounded-xl p-6 mb-8">
          <h3 className="font-display text-lg font-semibold text-ink mb-4">
            {t.report.styleSection}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div>
              <p className="font-semibold text-ink mb-1.5">{t.report.paletteLabel}</p>
              <p className="text-ink-muted leading-relaxed">
                {(report.styleRecommendations?.palette || []).join(" · ")}
              </p>
            </div>
            <div>
              <p className="font-semibold text-ink mb-1.5">{t.report.materialsLabel}</p>
              <p className="text-ink-muted leading-relaxed">
                {(report.styleRecommendations?.materials || []).join(" · ")}
              </p>
            </div>
            <div>
              <p className="font-semibold text-ink mb-1.5">{t.report.lightingLabel}</p>
              <p className="text-ink-muted leading-relaxed">
                {report.styleRecommendations?.lightingNote || ""}
              </p>
            </div>
            <div>
              <p className="font-semibold text-ink mb-1.5">{t.report.furnitureLabel}</p>
              <p className="text-ink-muted leading-relaxed">
                {report.styleRecommendations?.furnitureNote || ""}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
