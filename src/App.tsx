import { useEffect, useMemo, useRef, useState } from "react";
import { Globe, Mic } from "lucide-react";
import { CornerCompass } from "./components/CornerCompass";
import { CompassGuideView } from "./components/CompassGuideView";
import { PageOneSetup } from "./components/PageOneSetup";
import { PageTwoRoomStudio } from "./components/PageTwoRoomStudio";
import { VastuReportView } from "./components/VastuReportView";
import { VoiceStudio } from "./components/VoiceStudio";
import { LANGUAGE_OPTIONS, TRANSLATIONS } from "./i18n";
import {
  AppPage,
  CameraPreset,
  Direction,
  FurnitureKey,
  LanguageCode,
  Room3DLayoutResult,
  RoomMediaBundle,
  VastuFormConfig,
  VastuReport,
  ViewerMode,
  VoiceCommandResponse,
} from "./types";
import {
  ALL_DIRECTIONS,
  buildAutoVastuAllocations,
  buildDraftFloorPlan,
} from "./vastuLayout";

const DEFAULT_CONFIG: VastuFormConfig = {
  homeType: "Single floor",
  customHomeType: "",
  length: 40,
  width: 30,
  mainDoorDirection: "East",
  windows: ["North", "East", "North-East"],
  rooms: {
    bedroom: 2,
    bathroom: 1,
    kitchen: 1,
    hall: 1,
  },
  customRooms: [],
  furniture: ["Bed", "Sofa", "Wardrobe", "Table", "TV Unit"],
  customFurniture: [],
  style: "Modern",
  roomAllocations: {
    hall_1: "North-East",
    kitchen_1: "South-East",
    bedroom_1: "South-West",
    bedroom_2: "North-West",
    bathroom_1: "West",
  },
  furnitureAllocations: {
    Bed: "South-West",
    Sofa: "South-West",
    Wardrobe: "South-West",
    Table: "West",
    "TV Unit": "South-East",
  },
};

const VALID_FURNITURE: FurnitureKey[] = [
  "Bed",
  "Sofa",
  "Wardrobe",
  "Table",
  "TV Unit",
  "Desk",
  "Chair",
];

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [config, setConfig] = useState<VastuFormConfig>(DEFAULT_CONFIG);
  const [activePage, setActivePage] = useState<AppPage>("setup");

  // Page 2 per-room state
  const [viewerMode, setViewerMode] = useState<ViewerMode>("room");
  const [activeRoomKey, setActiveRoomKey] = useState<string>("hall_1");
  const [roomItemsMap, setRoomItemsMap] = useState<Record<string, string[]>>({});
  const [roomItemAllocationsMap, setRoomItemAllocationsMap] = useState<
    Record<string, Record<string, Direction>>
  >({});
  const [roomMediaMap, setRoomMediaMap] = useState<Record<string, RoomMediaBundle>>({});
  const [roomLayoutsMap, setRoomLayoutsMap] = useState<Record<string, Room3DLayoutResult>>({});

  // Page 3 report state
  const [report, setReport] = useState<VastuReport | null>(null);
  const [reportLanguage, setReportLanguage] = useState<LanguageCode>("en");
  const [useAiRooms, setUseAiRooms] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [reportError, setReportError] = useState("");
  const [translateError, setTranslateError] = useState("");

  // 3D total floor camera state
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("iso");
  const [exploded, setExploded] = useState(false);
  const [selectedFloorRoomId, setSelectedFloorRoomId] = useState<string | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const translateAbortRef = useRef(0);
  const reportCacheByLangRef = useRef<Partial<Record<LanguageCode, VastuReport>>>({});
  const failedTranslateLangsRef = useRef<Set<LanguageCode>>(new Set());
  const reportBaseKeyRef = useRef<number>(0);
  const t = TRANSLATIONS[language];

  const draftRooms = useMemo(() => buildDraftFloorPlan(config), [config]);
  const displayedRooms =
    useAiRooms && report && report.rooms.length > 0 ? report.rooms : draftRooms;

  const translateReportToLanguage = (targetLang: LanguageCode, forceRetry = false) => {
    if (!report || isGenerating) return;
    if (reportLanguage === targetLang) {
      setTranslateError("");
      return;
    }

    const cached = reportCacheByLangRef.current[targetLang];
    if (cached) {
      setReport(cached);
      setReportLanguage(targetLang);
      setTranslateError("");
      return;
    }

    if (!forceRetry && failedTranslateLangsRef.current.has(targetLang)) {
      return;
    }

    const reqId = ++translateAbortRef.current;
    const baseKey = reportBaseKeyRef.current;
    setIsTranslating(true);
    setTranslateError("");

    fetch("/api/translate-report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        report,
        targetLanguage: targetLang,
        sourceLanguage: reportLanguage,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.report) {
          throw new Error(data.error || "Unable to translate report right now.");
        }
        if (translateAbortRef.current === reqId && reportBaseKeyRef.current === baseKey) {
          const translatedReport = data.report as VastuReport;
          reportCacheByLangRef.current[targetLang] = translatedReport;
          failedTranslateLangsRef.current.delete(targetLang);
          setReport(translatedReport);
          setReportLanguage(targetLang);
          setTranslateError("");
        }
      })
      .catch((err) => {
        if (translateAbortRef.current === reqId && reportBaseKeyRef.current === baseKey) {
          failedTranslateLangsRef.current.add(targetLang);
          setTranslateError(
            err instanceof Error ? err.message : "Unable to translate report right now."
          );
        }
      })
      .finally(() => {
        if (translateAbortRef.current === reqId) setIsTranslating(false);
      });
  };

  // Automatically translate existing written report once per language when user switches language
  useEffect(() => {
    if (!report || reportLanguage === language || isGenerating) {
      if (report && reportLanguage === language) setTranslateError("");
      return;
    }
    translateReportToLanguage(language, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, report, reportLanguage, isGenerating]);

  const handleConfigChange = (next: VastuFormConfig) => {
    const structuralChange =
      next.homeType !== config.homeType ||
      next.customHomeType !== config.customHomeType ||
      next.rooms.bedroom !== config.rooms.bedroom ||
      next.rooms.bathroom !== config.rooms.bathroom ||
      next.rooms.kitchen !== config.rooms.kitchen ||
      next.rooms.hall !== config.rooms.hall ||
      next.customRooms.join("|") !== config.customRooms.join("|") ||
      JSON.stringify(next.roomAllocations) !== JSON.stringify(config.roomAllocations);
    if (structuralChange) {
      setUseAiRooms(false);
      setSelectedFloorRoomId(null);
    }
    setConfig(next);
  };

  const handleReset = () => {
    setConfig(DEFAULT_CONFIG);
    setRoomItemsMap({});
    setRoomItemAllocationsMap({});
    setRoomMediaMap({});
    setRoomLayoutsMap({});
    setReport(null);
    reportCacheByLangRef.current = {};
    failedTranslateLangsRef.current.clear();
    reportBaseKeyRef.current += 1;
    setUseAiRooms(false);
    setSelectedFloorRoomId(null);
    setExploded(false);
    setReportError("");
    setTranslateError("");
    setActivePage("setup");
  };

  const handleGenerateReport = async (
    overrideConfig?: VastuFormConfig,
    overrideLang?: LanguageCode
  ) => {
    const targetConfig = overrideConfig || config;
    const targetLang = overrideLang || language;
    setReportError("");
    setIsGenerating(true);
    setActivePage("report");

    // Gather summaries from any room photo/video analyses created on Page 2
    const roomMediaSummaries = Object.values(roomLayoutsMap).map((rl) => ({
      room: rl.roomLabel,
      direction: rl.roomDirection,
      summary: rl.summary,
      mediaInsights: rl.mediaInsights,
      placements: rl.placements.map((p) => `${p.item} in ${p.direction} (${p.status})`),
    }));

    // Include first available uploaded room photo as visual reference for the full report
    const firstRoomPhoto =
      Object.values(roomMediaMap).find((m) => m.photo?.dataUrl)?.photo?.dataUrl || null;

    try {
      const res = await fetch("/api/vastu-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: targetConfig,
          language: targetLang,
          layoutImage: null,
          homePhoto: firstRoomPhoto,
          roomMediaSummaries: roomMediaSummaries.length > 0 ? roomMediaSummaries : null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.report) {
        throw new Error(data.error || "Failed to generate Vastu report.");
      }

      const nextReport = data.report as VastuReport;
      const actualLang = (data.language as LanguageCode) || targetLang;
      reportBaseKeyRef.current += 1;
      reportCacheByLangRef.current = { [actualLang]: nextReport };
      failedTranslateLangsRef.current.clear();
      setTranslateError("");
      setReport(nextReport);
      setReportLanguage(actualLang);
      setUseAiRooms(true);
      setSelectedFloorRoomId(null);
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : "Unable to generate Vastu report."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleVoiceCommand = (cmd: VoiceCommandResponse) => {
    const u = cmd.updates || {};
    let nextLang = language;
    if (u.language && u.language in TRANSLATIONS) {
      nextLang = u.language;
      setLanguage(u.language);
    }

    const nextConfig: VastuFormConfig = {
      ...config,
      rooms: { ...config.rooms },
      windows: [...config.windows],
      customRooms: [...config.customRooms],
      furniture: [...config.furniture],
      customFurniture: [...config.customFurniture],
      roomAllocations: { ...config.roomAllocations },
      furnitureAllocations: { ...config.furnitureAllocations },
    };

    let structuralChanged = false;

    if (u.homeType) {
      nextConfig.homeType = u.homeType;
      structuralChanged = true;
    }
    if (typeof u.customHomeType === "string") {
      nextConfig.customHomeType = u.customHomeType;
      structuralChanged = true;
    }
    if (typeof u.length === "number" && u.length >= 12 && u.length <= 200) {
      nextConfig.length = Math.round(u.length);
    }
    if (typeof u.width === "number" && u.width >= 12 && u.width <= 200) {
      nextConfig.width = Math.round(u.width);
    }
    if (u.mainDoorDirection && ALL_DIRECTIONS.includes(u.mainDoorDirection)) {
      nextConfig.mainDoorDirection = u.mainDoorDirection;
    }
    if (Array.isArray(u.addWindows)) {
      u.addWindows.forEach((w) => {
        if (ALL_DIRECTIONS.includes(w as Direction) && !nextConfig.windows.includes(w as Direction)) {
          nextConfig.windows.push(w as Direction);
        }
      });
    }
    if (Array.isArray(u.removeWindows)) {
      nextConfig.windows = nextConfig.windows.filter((w) => !u.removeWindows!.includes(w));
    }
    if (typeof u.bedroomCount === "number" && u.bedroomCount >= 0 && u.bedroomCount <= 8) {
      nextConfig.rooms.bedroom = u.bedroomCount;
      structuralChanged = true;
    }
    if (typeof u.bathroomCount === "number" && u.bathroomCount >= 0 && u.bathroomCount <= 8) {
      nextConfig.rooms.bathroom = u.bathroomCount;
      structuralChanged = true;
    }
    if (typeof u.kitchenCount === "number" && u.kitchenCount >= 0 && u.kitchenCount <= 8) {
      nextConfig.rooms.kitchen = u.kitchenCount;
      structuralChanged = true;
    }
    if (typeof u.hallCount === "number" && u.hallCount >= 1 && u.hallCount <= 8) {
      nextConfig.rooms.hall = u.hallCount;
      structuralChanged = true;
    }
    if (Array.isArray(u.addCustomRooms)) {
      u.addCustomRooms.forEach((r) => {
        const clean = r.trim();
        if (clean && !nextConfig.customRooms.includes(clean)) {
          nextConfig.customRooms.push(clean);
          structuralChanged = true;
        }
      });
    }
    if (Array.isArray(u.addFurniture)) {
      u.addFurniture.forEach((f) => {
        if (
          VALID_FURNITURE.includes(f as FurnitureKey) &&
          !nextConfig.furniture.includes(f as FurnitureKey)
        ) {
          nextConfig.furniture.push(f as FurnitureKey);
        }
      });
    }
    if (Array.isArray(u.addCustomFurniture)) {
      u.addCustomFurniture.forEach((f) => {
        const clean = f.trim();
        if (clean && !nextConfig.customFurniture.includes(clean)) {
          nextConfig.customFurniture.push(clean);
        }
      });
    }
    if (u.style) nextConfig.style = u.style;
    if (u.roomAllocations && typeof u.roomAllocations === "object") {
      Object.entries(u.roomAllocations).forEach(([rk, dir]) => {
        if (ALL_DIRECTIONS.includes(dir)) {
          nextConfig.roomAllocations[rk] = dir;
          structuralChanged = true;
        }
      });
    }
    if (u.furnitureAllocations && typeof u.furnitureAllocations === "object") {
      Object.entries(u.furnitureAllocations).forEach(([item, dir]) => {
        if (ALL_DIRECTIONS.includes(dir)) {
          nextConfig.furnitureAllocations[item] = dir;
        }
      });
    }
    if (cmd.action === "auto_allocate_vastu") {
      const auto = buildAutoVastuAllocations(nextConfig);
      nextConfig.roomAllocations = auto.roomAllocations;
      nextConfig.furnitureAllocations = auto.furnitureAllocations;
      structuralChanged = true;
    }

    if (structuralChanged) setUseAiRooms(false);
    setConfig(nextConfig);

    switch (cmd.action) {
      case "generate_report":
        void handleGenerateReport(nextConfig, nextLang);
        break;
      case "view_3d":
        setActivePage("room3d");
        setViewerMode("floor");
        break;
      case "view_report":
        setActivePage("report");
        break;
      case "view_compass":
        setActivePage("compass");
        break;
      case "camera_iso":
        setActivePage("room3d");
        setViewerMode("floor");
        setCameraPreset("iso");
        break;
      case "camera_top":
        setActivePage("room3d");
        setViewerMode("floor");
        setCameraPreset("top");
        break;
      case "camera_front":
        setActivePage("room3d");
        setViewerMode("floor");
        setCameraPreset("front");
        break;
      case "toggle_explode":
        setActivePage("room3d");
        setViewerMode("floor");
        setExploded((prev) => !prev);
        break;
      case "reset_form":
        handleReset();
        break;
      default:
        break;
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-canvas text-ink">
      {/* Strict 3-Zone Top Bar */}
      <header className="h-14 shrink-0 bg-surface border-b border-line px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8 z-30">
        {/* Zone 1: Single wordmark */}
        <button
          type="button"
          onClick={() => setActivePage("setup")}
          className="font-display text-lg sm:text-xl font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer"
        >
          VastuZen
        </button>

        {/* Zone 2: Clean 3-Page Workflow Links + Compass Guide */}
        <nav className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActivePage("setup")}
            className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors pb-0.5 ${
              activePage === "setup"
                ? "text-ink border-b-2 border-accent"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            1. Plan & Directions
          </button>

          <button
            type="button"
            onClick={() => setActivePage("room3d")}
            className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors pb-0.5 ${
              activePage === "room3d"
                ? "text-ink border-b-2 border-accent"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            2. Room & 3D
          </button>

          <button
            type="button"
            onClick={() => setActivePage("report")}
            className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors pb-0.5 ${
              activePage === "report"
                ? "text-ink border-b-2 border-accent"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            3. {t.nav.report}
          </button>

          <button
            type="button"
            onClick={() => setActivePage("compass")}
            className={`hidden sm:inline-block whitespace-nowrap shrink-0 cursor-pointer transition-colors pb-0.5 ${
              activePage === "compass"
                ? "text-ink border-b-2 border-accent"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {t.nav.compass}
          </button>
        </nav>

        {/* Zone 3: Language Switcher */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Globe className="w-3.5 h-3.5 text-ink-muted shrink-0" />
          <select
            aria-label="Select Language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageCode)}
            className="h-8 pl-1 pr-2 rounded-md border border-line bg-canvas/50 text-xs font-medium text-ink focus:outline-none focus:border-accent cursor-pointer whitespace-nowrap"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeLabel}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 relative overflow-hidden">
        {activePage === "setup" && (
          <PageOneSetup
            t={t}
            config={config}
            onChange={handleConfigChange}
            onReset={handleReset}
            onContinueToRoom3D={() => {
              setViewerMode("room");
              setActivePage("room3d");
            }}
          />
        )}

        {activePage === "room3d" && (
          <PageTwoRoomStudio
            t={t}
            language={language}
            config={config}
            floorRooms={displayedRooms}
            isAiFloorLayout={useAiRooms && !!report}
            cameraPreset={cameraPreset}
            onCameraPresetChange={setCameraPreset}
            exploded={exploded}
            onExplodedChange={setExploded}
            selectedFloorRoomId={selectedFloorRoomId}
            onSelectFloorRoom={setSelectedFloorRoomId}
            viewerMode={viewerMode}
            onViewerModeChange={setViewerMode}
            activeRoomKey={activeRoomKey}
            onActiveRoomKeyChange={setActiveRoomKey}
            roomItemsMap={roomItemsMap}
            onRoomItemsChange={(rk, items) =>
              setRoomItemsMap((prev) => ({ ...prev, [rk]: items }))
            }
            roomItemAllocationsMap={roomItemAllocationsMap}
            onRoomItemAllocationsChange={(rk, allocs) =>
              setRoomItemAllocationsMap((prev) => ({ ...prev, [rk]: allocs }))
            }
            roomMediaMap={roomMediaMap}
            onRoomMediaChange={(rk, media) =>
              setRoomMediaMap((prev) => ({ ...prev, [rk]: media }))
            }
            roomLayoutsMap={roomLayoutsMap}
            onRoomLayoutGenerated={(rk, layout) =>
              setRoomLayoutsMap((prev) => ({ ...prev, [rk]: layout }))
            }
            onBackToSetup={() => setActivePage("setup")}
            onGoToReport={() => {
              if (!report) void handleGenerateReport();
              else setActivePage("report");
            }}
          />
        )}

        {activePage === "report" && (
          <div className="h-full w-full relative">
            {reportError && !isGenerating && (
              <div className="max-w-4xl mx-auto px-6 pt-4">
                <p className="text-xs text-alert bg-alert-soft border border-alert/25 rounded-lg px-3.5 py-2">
                  {reportError}
                </p>
              </div>
            )}
            <VastuReportView
              t={t}
              language={language}
              reportLanguage={reportLanguage}
              config={config}
              report={report}
              isGenerating={isGenerating}
              isTranslating={isTranslating}
              translateError={translateError}
              onRetryTranslate={() => translateReportToLanguage(language, true)}
              onGenerate={() => void handleGenerateReport()}
              onOpen3D={() => {
                setUseAiRooms(true);
                setViewerMode("floor");
                setActivePage("room3d");
              }}
              onInspectRoomIn3D={(roomId) => {
                setUseAiRooms(true);
                setSelectedFloorRoomId(roomId);
                setViewerMode("floor");
                setActivePage("room3d");
              }}
            />
          </div>
        )}

        {activePage === "compass" && (
          <CompassGuideView
            t={t}
            language={language}
            mainDoorDirection={config.mainDoorDirection}
            onSelectDoorDirection={(dir) => {
              handleConfigChange({ ...config, mainDoorDirection: dir });
            }}
          />
        )}

        {/* Persistent Direction Compass at Top-Right Corner on all 3 workflow pages */}
        {activePage !== "compass" && (
          <div className="hidden sm:block absolute top-4 right-4 z-20">
            <CornerCompass
              language={language}
              t={t}
              mainDoorDirection={config.mainDoorDirection}
              onSelectDoorDirection={(dir) =>
                handleConfigChange({ ...config, mainDoorDirection: dir })
              }
            />
          </div>
        )}

        {/* Mobile Compact Compass trigger */}
        {activePage !== "compass" && (
          <button
            type="button"
            onClick={() => setActivePage("compass")}
            className="sm:hidden absolute top-3 right-3 z-20 bg-surface/95 border border-line rounded-lg px-2.5 py-1.5 text-[11px] font-mono font-medium text-ink shadow-sm cursor-pointer"
          >
            N · {t.directions[config.mainDoorDirection]}
          </button>
        )}
      </main>

      {/* AI Voice Assistant Launcher */}
      {!voiceOpen && (
        <button
          type="button"
          onClick={() => setVoiceOpen(true)}
          className="fixed bottom-5 right-5 z-30 h-11 px-4 rounded-full bg-ink hover:bg-accent text-white text-xs font-medium shadow-[0_8px_24px_rgba(29,33,30,0.22)] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer no-print"
        >
          <Mic className="w-4 h-4 shrink-0" />
          <span>{t.voice.buttonLabel}</span>
        </button>
      )}

      {/* AI Voice Studio Drawer */}
      <VoiceStudio
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        t={t}
        language={language}
        onLanguageChange={setLanguage}
        config={config}
        onCommandResult={handleVoiceCommand}
      />
    </div>
  );
}
