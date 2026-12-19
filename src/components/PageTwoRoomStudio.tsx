import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Box,
  Building2,
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Video,
} from "lucide-react";
import { TranslationPack } from "../i18n";
import {
  CameraPreset,
  Direction,
  FloorPlanRoom,
  LanguageCode,
  Room3DLayoutResult,
  RoomMediaBundle,
  RoomSlotItem,
  VastuFormConfig,
  ViewerMode,
} from "../types";
import {
  ALL_DIRECTIONS,
  DIRECTION_TO_CODE,
  buildLocalRoomVastuPlacements,
  evaluateFurnitureAllocation,
  getDefaultRoomDirection,
  getDefaultRoomItems,
  getRoomCatalogItems,
  getRoomSlots,
} from "../vastuLayout";
import { processUploadedFile, processUploadedVideo } from "../utils/imageUpload";
import { RoomInterior3DViewer } from "./RoomInterior3DViewer";
import { Vastu3DViewer } from "./Vastu3DViewer";

interface PageTwoRoomStudioProps {
  t: TranslationPack;
  language: LanguageCode;
  config: VastuFormConfig;
  floorRooms: FloorPlanRoom[];
  isAiFloorLayout: boolean;
  cameraPreset: CameraPreset;
  onCameraPresetChange: (preset: CameraPreset) => void;
  exploded: boolean;
  onExplodedChange: (exploded: boolean) => void;
  selectedFloorRoomId: string | null;
  onSelectFloorRoom: (id: string | null) => void;
  viewerMode: ViewerMode;
  onViewerModeChange: (mode: ViewerMode) => void;
  activeRoomKey: string;
  onActiveRoomKeyChange: (key: string) => void;
  roomItemsMap: Record<string, string[]>;
  onRoomItemsChange: (roomKey: string, items: string[]) => void;
  roomItemAllocationsMap: Record<string, Record<string, Direction>>;
  onRoomItemAllocationsChange: (roomKey: string, allocs: Record<string, Direction>) => void;
  roomMediaMap: Record<string, RoomMediaBundle>;
  onRoomMediaChange: (roomKey: string, media: RoomMediaBundle) => void;
  roomLayoutsMap: Record<string, Room3DLayoutResult>;
  onRoomLayoutGenerated: (roomKey: string, layout: Room3DLayoutResult) => void;
  onBackToSetup: () => void;
  onGoToReport: () => void;
}

export function PageTwoRoomStudio({
  t,
  language,
  config,
  floorRooms,
  isAiFloorLayout,
  cameraPreset,
  onCameraPresetChange,
  exploded,
  onExplodedChange,
  selectedFloorRoomId,
  onSelectFloorRoom,
  viewerMode,
  onViewerModeChange,
  activeRoomKey,
  onActiveRoomKeyChange,
  roomItemsMap,
  onRoomItemsChange,
  roomItemAllocationsMap,
  onRoomItemAllocationsChange,
  roomMediaMap,
  onRoomMediaChange,
  roomLayoutsMap,
  onRoomLayoutGenerated,
  onBackToSetup,
  onGoToReport,
}: PageTwoRoomStudioProps) {
  const [customItemInput, setCustomItemInput] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [videoBusy, setVideoBusy] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [genBusy, setGenBusy] = useState(false);
  const [genError, setGenError] = useState("");
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const photoCamRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const videoCamRef = useRef<HTMLInputElement | null>(null);

  const roomSlots = useMemo(() => getRoomSlots(config), [config]);

  const activeSlot: RoomSlotItem = useMemo(() => {
    const found = roomSlots.find((s) => s.key === activeRoomKey);
    return found || roomSlots[0] || {
      key: "hall_1",
      label: "Hall",
      roomType: "hall",
      kind: "hall",
    };
  }, [roomSlots, activeRoomKey]);

  // Keep activeRoomKey valid if user edited rooms on Page 1
  useEffect(() => {
    if (roomSlots.length > 0 && !roomSlots.some((s) => s.key === activeRoomKey)) {
      onActiveRoomKeyChange(roomSlots[0].key);
    }
  }, [roomSlots, activeRoomKey, onActiveRoomKeyChange]);

  const activeRoomDir: Direction = useMemo(() => {
    if (config.roomAllocations[activeSlot.key]) return config.roomAllocations[activeSlot.key];
    return getDefaultRoomDirection(activeSlot, 0);
  }, [config.roomAllocations, activeSlot]);

  const catalogItems = useMemo(
    () => getRoomCatalogItems(activeSlot.roomType),
    [activeSlot.roomType]
  );

  const selectedItems = useMemo(() => {
    if (roomItemsMap[activeSlot.key]) return roomItemsMap[activeSlot.key];
    return getDefaultRoomItems(activeSlot.roomType);
  }, [roomItemsMap, activeSlot]);

  const currentItemAllocs = useMemo(
    () => roomItemAllocationsMap[activeSlot.key] || {},
    [roomItemAllocationsMap, activeSlot.key]
  );

  const currentMedia: RoomMediaBundle = roomMediaMap[activeSlot.key] || {
    photo: null,
    video: null,
  };

  const aiLayout = roomLayoutsMap[activeSlot.key] || null;

  const displayedPlacements = useMemo(() => {
    // Always compute live Vastu placements from current selectedItems + dropdown allocations;
    // when an AI layout exists for this exact item set without manual override, reuse its refined positions.
    const localPlacements = buildLocalRoomVastuPlacements(selectedItems, currentItemAllocs);
    if (!aiLayout || aiLayout.placements.length === 0) return localPlacements;
    const aiByItem = new Map(aiLayout.placements.map((p) => [p.item.toLowerCase(), p]));
    return localPlacements.map((loc) => {
      const aiMatch = aiByItem.get(loc.item.toLowerCase());
      if (aiMatch && (!currentItemAllocs[loc.item] || currentItemAllocs[loc.item] === aiMatch.direction)) {
        return aiMatch;
      }
      return loc;
    });
  }, [aiLayout, selectedItems, currentItemAllocs]);

  const toggleItem = (item: string) => {
    const exists = selectedItems.includes(item);
    const next = exists
      ? selectedItems.filter((i) => i !== item)
      : [...selectedItems, item];
    onRoomItemsChange(activeSlot.key, next);
  };

  const addCustomItem = () => {
    const clean = customItemInput.trim();
    if (!clean || selectedItems.includes(clean)) return;
    onRoomItemsChange(activeSlot.key, [...selectedItems, clean]);
    setCustomItemInput("");
  };

  const updateItemDirection = (item: string, dir: Direction) => {
    onRoomItemAllocationsChange(activeSlot.key, {
      ...currentItemAllocs,
      [item]: dir,
    });
  };

  const autoPlaceRoomItems = () => {
    const next: Record<string, Direction> = {};
    selectedItems.forEach((item) => {
      const lower = item.toLowerCase();
      if (lower.includes("sink") || lower.includes("pooja") || lower.includes("altar") || lower.includes("lamp")) {
        next[item] = "North-East";
      } else if (lower.includes("stove") || lower.includes("fridge")) {
        next[item] = "South-East";
      } else {
        next[item] = evaluateFurnitureAllocation(item, "North").recommended;
      }
    });
    onRoomItemAllocationsChange(activeSlot.key, next);
  };

  const handlePhotoFile = async (file?: File | null) => {
    if (!file) return;
    setMediaError("");
    setPhotoBusy(true);
    try {
      const asset = await processUploadedFile(file, false);
      onRoomMediaChange(activeSlot.key, { ...currentMedia, photo: asset });
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : "Could not load photo.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleVideoFile = async (file?: File | null) => {
    if (!file) return;
    setMediaError("");
    setVideoBusy(true);
    try {
      const prevUrl = currentMedia.video?.objectUrl;
      const video = await processUploadedVideo(file);
      if (prevUrl) URL.revokeObjectURL(prevUrl);
      onRoomMediaChange(activeSlot.key, { ...currentMedia, video });
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : "Could not load video.");
    } finally {
      setVideoBusy(false);
    }
  };

  const handleGenerateRoom3D = async () => {
    if (selectedItems.length === 0) {
      setGenError("Select at least one furniture item for this room.");
      return;
    }
    setGenError("");
    setGenBusy(true);
    setMobilePanelOpen(false);
    onViewerModeChange("room");

    try {
      const res = await fetch("/api/room-layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config,
          roomSlot: activeSlot,
          roomDirection: activeRoomDir,
          selectedItems,
          itemAllocations: currentItemAllocs,
          roomPhoto: currentMedia.photo?.dataUrl || null,
          roomVideo: currentMedia.video?.dataUrl || null,
          videoKeyframes: currentMedia.video?.keyframes || [],
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.layout) {
        throw new Error(data.error || "Failed to generate 3D room placement.");
      }
      const layout = data.layout as Room3DLayoutResult;
      onRoomLayoutGenerated(activeSlot.key, layout);

      // Sync AI's optimal Vastu direction back into item allocations
      const nextAllocs: Record<string, Direction> = { ...currentItemAllocs };
      layout.placements.forEach((p) => {
        if (ALL_DIRECTIONS.includes(p.direction)) nextAllocs[p.item] = p.direction;
      });
      onRoomItemAllocationsChange(activeSlot.key, nextAllocs);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Unable to generate 3D room layout.");
    } finally {
      setGenBusy(false);
    }
  };

  const handleOpenRoomFromFloor = (room: FloorPlanRoom) => {
    const match = roomSlots.find(
      (s) =>
        room.id.includes(s.key) ||
        s.label.toLowerCase() === room.name.toLowerCase() ||
        s.roomType === room.roomType
    );
    if (match) {
      onActiveRoomKeyChange(match.key);
    }
    onViewerModeChange("room");
  };

  // All displayed checkbox options = room catalog + any custom selected items
  const allItemChoices = useMemo(() => {
    const merged = [...catalogItems];
    selectedItems.forEach((it) => {
      if (!merged.includes(it)) merged.push(it);
    });
    return merged;
  }, [catalogItems, selectedItems]);

  return (
    <div className="h-full w-full flex relative overflow-hidden bg-canvas">
      {/* LEFT: Room Selector, Furniture Picker, Photo & Video Upload */}
      <aside
        className={`${
          mobilePanelOpen ? "flex absolute inset-0 z-25" : "hidden lg:flex"
        } lg:relative lg:w-[400px] xl:w-[430px] shrink-0 flex-col h-full bg-surface border-r border-line`}
      >
        <div className="flex-1 overflow-y-auto arch-scroll p-5 space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono text-accent">Step 2 of 3</p>
              <h2 className="font-display text-xl font-semibold text-ink leading-tight">
                Room Studio & 3D
              </h2>
            </div>
            <button
              type="button"
              onClick={onBackToSetup}
              className="h-8 px-2.5 rounded-lg border border-line text-xs text-ink-muted hover:text-ink inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Page 1
            </button>
          </div>

          {/* 01. Pick a Room (from Page 1) */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-ink">
              01. Choose a Room from Page 1
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {roomSlots.map((slot) => {
                const dir =
                  config.roomAllocations[slot.key] || getDefaultRoomDirection(slot, 0);
                const active = slot.key === activeSlot.key;
                const hasMedia = !!(roomMediaMap[slot.key]?.photo || roomMediaMap[slot.key]?.video);
                return (
                  <button
                    key={slot.key}
                    type="button"
                    onClick={() => {
                      onActiveRoomKeyChange(slot.key);
                      onViewerModeChange("room");
                      setGenError("");
                    }}
                    className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? "bg-accent-soft border-accent text-ink"
                        : "bg-canvas/40 border-line text-ink-muted hover:text-ink"
                    }`}
                  >
                    <p className="text-xs font-semibold truncate">{slot.label}</p>
                    <p className="text-[10px] font-mono mt-0.5 flex items-center justify-between">
                      <span>{DIRECTION_TO_CODE[dir]}</span>
                      {hasMedia && <span className="text-ideal">Media</span>}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 02. Select Furniture & Other Items */}
          <section className="pt-4 border-t border-line space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-ink">
                02. Furniture & Items ({selectedItems.length})
              </h3>
              <button
                type="button"
                onClick={autoPlaceRoomItems}
                className="text-[11px] font-medium text-accent hover:text-accent-hover cursor-pointer whitespace-nowrap"
              >
                Auto-Place Vastu
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {allItemChoices.map((item) => {
                const checked = selectedItems.includes(item);
                return (
                  <label
                    key={item}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                      checked
                        ? "bg-accent-soft/65 border-accent/45 text-ink font-medium"
                        : "bg-canvas/30 border-line text-ink-muted hover:text-ink"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItem(item)}
                      className="accent-[#B05E29]"
                    />
                    <span className="truncate">{item}</span>
                  </label>
                );
              })}
            </div>

            {/* Add Custom Item */}
            <div className="flex gap-2">
              <input
                type="text"
                value={customItemInput}
                onChange={(e) => setCustomItemInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomItem();
                  }
                }}
                placeholder="Add other item (e.g. Safe, Bookshelf)"
                className="flex-1 h-9 px-3 rounded-lg border border-line bg-canvas/40 text-xs text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent"
              />
              <button
                type="button"
                onClick={addCustomItem}
                className="h-9 px-3 rounded-lg bg-ink hover:bg-accent text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>

            {/* Compact per-item direction selectors */}
            {selectedItems.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {displayedPlacements.map((p) => (
                  <div
                    key={p.item}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-line bg-canvas/35 text-xs"
                  >
                    <div className="min-w-0 flex items-center gap-1.5">
                      {p.status === "ideal" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-ideal shrink-0" />
                      ) : p.status === "attention" ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-alert shrink-0" />
                      ) : null}
                      <span className="font-medium text-ink truncate">{p.item}</span>
                    </div>
                    <select
                      aria-label={`Direction for ${p.item}`}
                      value={p.direction}
                      onChange={(e) => updateItemDirection(p.item, e.target.value as Direction)}
                      className="h-7 px-1.5 rounded border border-line bg-surface text-[11px] font-medium text-ink cursor-pointer"
                    >
                      {ALL_DIRECTIONS.map((dir) => (
                        <option key={dir} value={dir}>
                          {t.directions[dir]} ({DIRECTION_TO_CODE[dir]})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 03. Upload Photo & Video of the Room */}
          <section className="pt-4 border-t border-line space-y-3">
            <h3 className="text-xs font-semibold text-ink">
              03. Upload Photo & Video of {activeSlot.label}
            </h3>

            {/* Hidden explicit file inputs */}
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*,.heic,.heif,.jpg,.jpeg,.png,.webp,.bmp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                void handlePhotoFile(f);
              }}
            />
            <input
              ref={photoCamRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                void handlePhotoFile(f);
              }}
            />
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*,.mp4,.mov,.webm,.m4v,.avi"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                void handleVideoFile(f);
              }}
            />
            <input
              ref={videoCamRef}
              type="file"
              accept="video/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                void handleVideoFile(f);
              }}
            />

            {/* Room Photo Upload Box */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handlePhotoFile(e.dataTransfer.files?.[0]);
              }}
              className="border border-dashed border-line rounded-xl p-3 bg-canvas/30"
            >
              {currentMedia.photo ? (
                <div className="flex items-center gap-3">
                  <img
                    src={currentMedia.photo.dataUrl}
                    alt={currentMedia.photo.name}
                    className="w-14 h-14 rounded-lg object-cover border border-line shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-ink truncate">
                      {currentMedia.photo.name}
                    </p>
                    <p className="text-[11px] text-ideal mt-0.5">
                      Photo ready · {currentMedia.photo.sizeKB} KB
                    </p>
                    <div className="mt-1.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="text-[11px] font-medium text-accent hover:underline cursor-pointer"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={() => onRoomMediaChange(activeSlot.key, { ...currentMedia, photo: null })}
                        className="text-[11px] font-medium text-ink-muted hover:text-alert cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-ink-muted">
                    {photoBusy ? (
                      <Loader2 className="w-4 h-4 text-accent animate-spin shrink-0" />
                    ) : (
                      <ImageIcon className="w-4 h-4 text-accent shrink-0" />
                    )}
                    <span>{photoBusy ? "Preparing photo..." : "Room photo (JPG, PNG, HEIC)"}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="flex-1 h-8 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium text-ink cursor-pointer"
                    >
                      Choose Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => photoCamRef.current?.click()}
                      className="h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium text-ink inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Camera
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Room Video Upload Box */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleVideoFile(e.dataTransfer.files?.[0]);
              }}
              className="border border-dashed border-line rounded-xl p-3 bg-canvas/30"
            >
              {currentMedia.video ? (
                <div className="space-y-2">
                  <video
                    src={currentMedia.video.objectUrl}
                    controls
                    playsInline
                    className="w-full h-32 rounded-lg bg-black/90 object-cover border border-line"
                  />
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-ink truncate font-medium">
                      {currentMedia.video.name} · {currentMedia.video.sizeMB} MB
                      {currentMedia.video.durationSec > 0 ? ` · ${currentMedia.video.durationSec}s` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (currentMedia.video?.objectUrl) {
                          URL.revokeObjectURL(currentMedia.video.objectUrl);
                        }
                        onRoomMediaChange(activeSlot.key, { ...currentMedia, video: null });
                      }}
                      className="text-ink-muted hover:text-alert inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-ink-muted">
                    {videoBusy ? (
                      <Loader2 className="w-4 h-4 text-accent animate-spin shrink-0" />
                    ) : (
                      <Video className="w-4 h-4 text-accent shrink-0" />
                    )}
                    <span>{videoBusy ? "Processing video..." : "Room video (MP4, WebM, MOV)"}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => videoInputRef.current?.click()}
                      className="flex-1 h-8 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium text-ink cursor-pointer"
                    >
                      Choose Video
                    </button>
                    <button
                      type="button"
                      onClick={() => videoCamRef.current?.click()}
                      className="h-8 px-3 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium text-ink inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Record
                    </button>
                  </div>
                </div>
              )}
            </div>

            {mediaError && <p className="text-xs text-alert">{mediaError}</p>}
          </section>

          {/* AI Photo/Video Insight Card when generated */}
          {aiLayout && (
            <section className="rounded-xl border border-ideal/30 bg-ideal-soft/45 p-3.5 space-y-1.5 text-xs">
              <p className="font-semibold text-ideal">AI Vastu Analysis Ready</p>
              <p className="text-ink leading-relaxed">{aiLayout.summary}</p>
              {aiLayout.mediaInsights && (
                <p className="text-ink-muted leading-relaxed pt-1 border-t border-ideal/20">
                  {aiLayout.mediaInsights}
                </p>
              )}
            </section>
          )}
        </div>

        {/* Bottom Sticky Action Footer */}
        <div className="p-4 border-t border-line bg-surface space-y-2 shrink-0">
          {genError && <p className="text-xs text-alert">{genError}</p>}
          <button
            type="button"
            onClick={() => void handleGenerateRoom3D()}
            disabled={genBusy}
            className="w-full h-11 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-65 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {genBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>
              {genBusy
                ? "Generating 3D Vastu Placement..."
                : `Generate ${activeSlot.label} 3D & Vastu Placement`}
            </span>
          </button>

          <button
            type="button"
            onClick={onGoToReport}
            className="w-full h-9 rounded-lg border border-line bg-canvas/60 hover:bg-surface-muted text-xs font-semibold text-ink inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Next: Vastu Report & Voiceover</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* RIGHT: Separate Room 3D & Total Floor 3D Viewport */}
      <section className="flex-1 min-w-0 h-full relative overflow-hidden">
        {/* Top-Left Segmented Switcher: Room 3D vs Total Floor 3D */}
        <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobilePanelOpen((p) => !p)}
            className="lg:hidden h-9 px-3 rounded-lg bg-surface border border-line text-xs font-semibold text-ink shadow-sm cursor-pointer"
          >
            {mobilePanelOpen ? "View 3D" : "Edit Room"}
          </button>

          <div className="bg-surface/95 border border-line rounded-xl p-1 shadow-[0_6px_18px_rgba(29,33,30,0.08)] inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onViewerModeChange("room")}
              className={`h-7 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                viewerMode === "room"
                  ? "bg-accent text-white"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>{activeSlot.label} 3D</span>
            </button>
            <button
              type="button"
              onClick={() => onViewerModeChange("floor")}
              className={`h-7 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                viewerMode === "floor"
                  ? "bg-accent text-white"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Total Floor 3D</span>
            </button>
          </div>
        </div>

        {viewerMode === "room" ? (
          <RoomInterior3DViewer
            t={t}
            roomSlot={activeSlot}
            roomDirection={activeRoomDir}
            style={config.style}
            placements={displayedPlacements}
            isAiGenerated={!!aiLayout}
            roomPhotoUrl={currentMedia.photo?.dataUrl || null}
          />
        ) : (
          <Vastu3DViewer
            t={t}
            config={config}
            rooms={floorRooms}
            isAiLayout={isAiFloorLayout}
            cameraPreset={cameraPreset}
            onCameraPresetChange={onCameraPresetChange}
            exploded={exploded}
            onExplodedChange={onExplodedChange}
            selectedRoomId={selectedFloorRoomId}
            onSelectRoom={onSelectFloorRoom}
            onOpenRoom3D={handleOpenRoomFromFloor}
            topOffsetClass="top-16"
          />
        )}
      </section>
    </div>
  );
}
