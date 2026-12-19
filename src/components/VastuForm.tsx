import { ChangeEvent, DragEvent, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Compass,
  FileText,
  Image as ImageIcon,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { processUploadedFile } from "../utils/imageUpload";
import { TranslationPack } from "../i18n";
import {
  Direction,
  FurnitureKey,
  HomeType,
  StylePreference,
  VastuFormConfig,
  VastuStatus,
} from "../types";
import {
  ALL_DIRECTIONS,
  buildAutoVastuAllocations,
  evaluateFurnitureAllocation,
  evaluateRoomAllocation,
  formatAreaSqFt,
  formatRatio,
  getDefaultRoomDirection,
  getRoomSlots,
} from "../vastuLayout";

const HOME_TYPES: HomeType[] = [
  "Apartment",
  "Single floor",
  "Double floor",
  "Office",
  "Shop",
];

const FURNITURE_KEYS: FurnitureKey[] = [
  "Bed",
  "Sofa",
  "Wardrobe",
  "Table",
  "TV Unit",
  "Desk",
  "Chair",
];

const STYLE_OPTIONS: StylePreference[] = [
  "Modern",
  "Minimalist",
  "Traditional",
  "Luxury",
];

interface VastuFormProps {
  t: TranslationPack;
  config: VastuFormConfig;
  onChange: (next: VastuFormConfig) => void;
  layoutFile: { name: string; dataUrl: string; type: string } | null;
  homePhoto: { name: string; dataUrl: string; type: string } | null;
  onLayoutFileChange: (file: { name: string; dataUrl: string; type: string } | null) => void;
  onHomePhotoChange: (file: { name: string; dataUrl: string; type: string } | null) => void;
  onGenerate: () => void;
  onReset: () => void;
  isGenerating: boolean;
  errorMessage?: string;
}

function statusTextColor(status: VastuStatus): string {
  if (status === "ideal") return "text-ideal";
  if (status === "attention") return "text-alert";
  return "text-warn";
}

export function VastuForm({
  t,
  config,
  onChange,
  layoutFile,
  homePhoto,
  onLayoutFileChange,
  onHomePhotoChange,
  onGenerate,
  onReset,
  isGenerating,
  errorMessage,
}: VastuFormProps) {
  const [customRoomDraft, setCustomRoomDraft] = useState("");
  const [customFurnitureDraft, setCustomFurnitureDraft] = useState("");
  const [layoutError, setLayoutError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [layoutBusy, setLayoutBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [dragTarget, setDragTarget] = useState<"layout" | "photo" | null>(null);

  const layoutInputRef = useRef<HTMLInputElement | null>(null);
  const layoutCamRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const photoCamRef = useRef<HTMLInputElement | null>(null);

  const roomSlots = getRoomSlots(config);
  const selectedFurniture = [...config.furniture, ...config.customFurniture];

  const getLocalizedRoomLabel = (slot: ReturnType<typeof getRoomSlots>[number]) => {
    if (slot.kind === "master_bedroom") return t.allocation.masterBedroom;
    if (slot.kind === "bedroom") {
      const n = slot.key.split("_")[1];
      return `${t.allocation.guestBedroom} ${n}`;
    }
    if (slot.kind === "bathroom") {
      const n = slot.key.split("_")[1];
      return config.rooms.bathroom > 1 ? `${t.form.bathroom} ${n}` : t.form.bathroom;
    }
    if (slot.kind === "kitchen") {
      const n = slot.key.split("_")[1];
      return config.rooms.kitchen > 1 ? `${t.form.kitchen} ${n}` : t.form.kitchen;
    }
    if (slot.kind === "hall") {
      const n = slot.key.split("_")[1];
      return config.rooms.hall > 1 ? `${t.form.hall} ${n}` : t.form.hall;
    }
    return slot.label;
  };

  const getLocalizedItemLabel = (item: string) => {
    return (t.furnitureLabels as Record<string, string>)[item] || item;
  };

  const toggleWindow = (dir: Direction) => {
    const exists = config.windows.includes(dir);
    onChange({
      ...config,
      windows: exists
        ? config.windows.filter((d) => d !== dir)
        : [...config.windows, dir],
    });
  };

  const adjustRoom = (
    key: keyof VastuFormConfig["rooms"],
    delta: number
  ) => {
    const min = key === "hall" ? 1 : 0;
    const max = 8;
    const nextVal = Math.max(min, Math.min(max, config.rooms[key] + delta));
    const nextRooms = { ...config.rooms, [key]: nextVal };
    const nextConfig: VastuFormConfig = { ...config, rooms: nextRooms };
    // Auto-assign default Vastu direction for any newly added room slot
    const nextAlloc = { ...config.roomAllocations };
    const slots = getRoomSlots(nextConfig);
    slots.forEach((slot, idx) => {
      if (!nextAlloc[slot.key]) {
        nextAlloc[slot.key] = getDefaultRoomDirection(
          slot,
          slot.roomType === "bedroom" ? Math.max(0, idx - 1) : 0
        );
      }
    });
    onChange({ ...nextConfig, roomAllocations: nextAlloc });
  };

  const setRoomDirection = (slotKey: string, direction: Direction) => {
    onChange({
      ...config,
      roomAllocations: { ...config.roomAllocations, [slotKey]: direction },
    });
  };

  const setFurnitureDirection = (item: string, direction: Direction) => {
    onChange({
      ...config,
      furnitureAllocations: { ...config.furnitureAllocations, [item]: direction },
    });
  };

  const handleAutoAllocateAll = () => {
    const auto = buildAutoVastuAllocations(config);
    onChange({
      ...config,
      roomAllocations: auto.roomAllocations,
      furnitureAllocations: auto.furnitureAllocations,
    });
  };

  const addCustomRoom = () => {
    const val = customRoomDraft.trim();
    if (!val || config.customRooms.includes(val)) return;
    const nextConfig: VastuFormConfig = {
      ...config,
      customRooms: [...config.customRooms, val],
    };
    const auto = buildAutoVastuAllocations(nextConfig);
    const key = `custom_${val}`;
    onChange({
      ...nextConfig,
      roomAllocations: {
        ...config.roomAllocations,
        [key]: auto.roomAllocations[key] || "North-East",
      },
    });
    setCustomRoomDraft("");
  };

  const removeCustomRoom = (room: string) => {
    const nextAlloc = { ...config.roomAllocations };
    delete nextAlloc[`custom_${room}`];
    onChange({
      ...config,
      customRooms: config.customRooms.filter((r) => r !== room),
      roomAllocations: nextAlloc,
    });
  };

  const toggleFurniture = (item: FurnitureKey) => {
    const exists = config.furniture.includes(item);
    const nextFurniture = exists
      ? config.furniture.filter((f) => f !== item)
      : [...config.furniture, item];
    const nextAlloc = { ...config.furnitureAllocations };
    if (!exists && !nextAlloc[item]) {
      const auto = buildAutoVastuAllocations({ ...config, furniture: nextFurniture });
      nextAlloc[item] = auto.furnitureAllocations[item] || "West";
    }
    onChange({
      ...config,
      furniture: nextFurniture,
      furnitureAllocations: nextAlloc,
    });
  };

  const addCustomFurniture = () => {
    const val = customFurnitureDraft.trim();
    if (!val || config.customFurniture.includes(val)) return;
    const nextCustom = [...config.customFurniture, val];
    const auto = buildAutoVastuAllocations({
      ...config,
      customFurniture: nextCustom,
    });
    onChange({
      ...config,
      customFurniture: nextCustom,
      furnitureAllocations: {
        ...config.furnitureAllocations,
        [val]: auto.furnitureAllocations[val] || "West",
      },
    });
    setCustomFurnitureDraft("");
  };

  const removeCustomFurniture = (item: string) => {
    const nextAlloc = { ...config.furnitureAllocations };
    delete nextAlloc[item];
    onChange({
      ...config,
      customFurniture: config.customFurniture.filter((f) => f !== item),
      furnitureAllocations: nextAlloc,
    });
  };

  const ingestFile = async (
    file: File,
    allowPdf: boolean,
    onDone: (file: { name: string; dataUrl: string; type: string } | null) => void,
    setErr: (msg: string) => void,
    setBusy: (busy: boolean) => void
  ) => {
    setErr("");
    setBusy(true);
    try {
      const processed = await processUploadedFile(file, allowPdf);
      onDone({
        name: processed.name,
        dataUrl: processed.dataUrl,
        type: processed.type,
      });
    } catch (err) {
      setErr(err instanceof Error ? err.message : t.form.fileError);
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = (
    event: ChangeEvent<HTMLInputElement>,
    allowPdf: boolean,
    onDone: (file: { name: string; dataUrl: string; type: string } | null) => void,
    setErr: (msg: string) => void,
    setBusy: (busy: boolean) => void
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void ingestFile(file, allowPdf, onDone, setErr, setBusy);
  };

  const handleDrop = (
    event: DragEvent<HTMLDivElement>,
    target: "layout" | "photo"
  ) => {
    event.preventDefault();
    event.stopPropagation();
    setDragTarget(null);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    if (target === "layout") {
      void ingestFile(file, true, onLayoutFileChange, setLayoutError, setLayoutBusy);
    } else {
      void ingestFile(file, false, onHomePhotoChange, setPhotoError, setPhotoBusy);
    }
  };

  return (
    <div className="bg-surface border-r border-line flex flex-col h-full">
      {/* Intro Heading */}
      <div className="px-6 pt-6 pb-5 border-b border-line">
        <p className="text-xs font-medium text-ink-muted mb-1">{t.hero.kicker}</p>
        <h1 className="font-display text-[26px] leading-[1.15] font-semibold text-ink tracking-tight">
          {t.hero.title} <span className="text-accent">{t.hero.titleAccent}</span>
        </h1>
        <p className="text-sm text-ink-muted mt-2 leading-relaxed">
          {t.hero.subtitle}
        </p>
      </div>

      {/* Scrollable Architectural Form */}
      <div className="flex-1 overflow-y-auto arch-scroll px-6 py-5 space-y-6">
        {/* 1. Home Type */}
        <section>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-semibold text-ink tracking-tight">
              01. {t.form.homeType}
            </h2>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              {t.form.reset}
            </button>
          </div>
          <select
            value={config.homeType}
            onChange={(e) =>
              onChange({ ...config, homeType: e.target.value as HomeType })
            }
            className="w-full h-10 px-3 rounded-lg border border-line bg-canvas/50 text-sm text-ink focus:outline-none focus:border-accent transition-colors"
          >
            {HOME_TYPES.map((ht) => (
              <option key={ht} value={ht}>
                {t.homeTypes[ht]}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={config.customHomeType}
            onChange={(e) =>
              onChange({ ...config, customHomeType: e.target.value })
            }
            placeholder={t.form.customHomeTypePlaceholder}
            className="mt-2 w-full h-10 px-3 rounded-lg border border-line bg-white text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent transition-colors"
          />
        </section>

        <hr className="border-line" />

        {/* 2. Dimensions */}
        <section>
          <div className="flex items-baseline justify-between gap-2 mb-2.5">
            <h2 className="text-xs font-semibold text-ink tracking-tight">
              02. {t.form.dimensions}
            </h2>
            <span className="text-[11px] font-mono tabular-nums text-ink-muted whitespace-nowrap">
              {formatAreaSqFt(config.length, config.width)} · {formatRatio(config.length, config.width)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-ink-muted block mb-1">{t.form.length}</span>
              <input
                type="number"
                min={12}
                max={200}
                value={config.length}
                onChange={(e) =>
                  onChange({
                    ...config,
                    length: Math.max(12, Math.min(200, Number(e.target.value) || 40)),
                  })
                }
                className="w-full h-10 px-3 rounded-lg border border-line bg-white text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-accent"
              />
            </label>
            <label className="block">
              <span className="text-xs text-ink-muted block mb-1">{t.form.width}</span>
              <input
                type="number"
                min={12}
                max={200}
                value={config.width}
                onChange={(e) =>
                  onChange({
                    ...config,
                    width: Math.max(12, Math.min(200, Number(e.target.value) || 30)),
                  })
                }
                className="w-full h-10 px-3 rounded-lg border border-line bg-white text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-accent"
              />
            </label>
          </div>
        </section>

        <hr className="border-line" />

        {/* 3. Main Door & Windows */}
        <section>
          <h2 className="text-xs font-semibold text-ink tracking-tight mb-2.5">
            03. {t.form.mainDoor}
          </h2>
          <select
            value={config.mainDoorDirection}
            onChange={(e) =>
              onChange({
                ...config,
                mainDoorDirection: e.target.value as Direction,
              })
            }
            className="w-full h-10 px-3 rounded-lg border border-line bg-canvas/50 text-sm text-ink focus:outline-none focus:border-accent transition-colors"
          >
            {ALL_DIRECTIONS.map((dir) => (
              <option key={dir} value={dir}>
                {t.directions[dir]}
              </option>
            ))}
          </select>

          <p className="text-xs font-medium text-ink-muted mt-4 mb-2">
            {t.form.windows}
          </p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
            {ALL_DIRECTIONS.map((dir) => {
              const checked = config.windows.includes(dir);
              return (
                <label
                  key={dir}
                  className="flex items-center gap-2 text-xs text-ink cursor-pointer select-none py-1"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleWindow(dir)}
                    className="w-4 h-4 rounded border-line accent-[#B05E29] cursor-pointer"
                  />
                  <span className="truncate">{t.directions[dir]}</span>
                </label>
              );
            })}
          </div>
        </section>

        <hr className="border-line" />

        {/* 4. Rooms + Per-Room Indian Vastu Direction Allocation */}
        <section>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h2 className="text-xs font-semibold text-ink tracking-tight">
              04. {t.form.rooms}
            </h2>
            <button
              type="button"
              onClick={handleAutoAllocateAll}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:text-accent-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Compass className="w-3 h-3" />
              {t.allocation.autoAllocate}
            </button>
          </div>
          <div className="divide-y divide-line border-y border-line">
            {(["bedroom", "bathroom", "kitchen", "hall"] as const).map((key) => (
              <div
                key={key}
                className="flex items-center justify-between py-2.5 text-sm text-ink"
              >
                <span>{t.form[key]}</span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => adjustRoom(key, -1)}
                    aria-label={`Decrease ${key}`}
                    className="w-7 h-7 rounded-md bg-surface-muted hover:bg-line text-ink flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-5 text-center font-mono tabular-nums text-sm font-medium">
                    {config.rooms[key]}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustRoom(key, 1)}
                    aria-label={`Increase ${key}`}
                    className="w-7 h-7 rounded-md bg-surface-muted hover:bg-line text-ink flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={customRoomDraft}
              onChange={(e) => setCustomRoomDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomRoom();
                }
              }}
              placeholder={t.form.customRoomPlaceholder}
              className="flex-1 h-9 px-3 rounded-lg border border-line bg-white text-xs text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent"
            />
            <button
              type="button"
              onClick={addCustomRoom}
              className="px-3.5 h-9 rounded-lg bg-surface-muted hover:bg-line text-xs font-medium text-ink transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.form.add}
            </button>
          </div>

          {/* Individual Room Indian Vastu Direction Allocators */}
          {roomSlots.length > 0 && (
            <div className="mt-4 pt-3 border-t border-line/70 space-y-2.5">
              <p className="text-[11px] font-semibold text-ink">
                {t.allocation.roomsSubtitle}
              </p>
              <p className="text-[11px] text-ink-muted leading-snug">
                {t.allocation.roomAllocHint}
              </p>
              <div className="divide-y divide-line/80">
                {roomSlots.map((slot, idx) => {
                  const chosenDir =
                    config.roomAllocations[slot.key] ||
                    getDefaultRoomDirection(
                      slot,
                      slot.roomType === "bedroom" ? Math.max(0, idx - 1) : 0
                    );
                  const evalRes = evaluateRoomAllocation(slot.roomType, chosenDir);
                  const statusLabel =
                    evalRes.status === "ideal"
                      ? t.allocation.idealTag
                      : evalRes.status === "attention"
                        ? t.allocation.avoidTag
                        : t.allocation.balancedTag;

                  return (
                    <div key={slot.key} className="py-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-1.5">
                          <span className="text-xs font-medium text-ink truncate">
                            {getLocalizedRoomLabel(slot)}
                          </span>
                          {slot.kind === "custom" && (
                            <button
                              type="button"
                              onClick={() => removeCustomRoom(slot.label)}
                              className="text-ink-muted hover:text-alert cursor-pointer shrink-0"
                              aria-label={`Remove ${slot.label}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <select
                          aria-label={`${slot.label} ${t.allocation.directionLabel}`}
                          value={chosenDir}
                          onChange={(e) =>
                            setRoomDirection(slot.key, e.target.value as Direction)
                          }
                          className="h-8 px-2 rounded-md border border-line bg-white text-[11px] font-medium text-ink focus:outline-none focus:border-accent shrink-0 cursor-pointer"
                        >
                          {ALL_DIRECTIONS.map((d) => (
                            <option key={d} value={d}>
                              {t.directions[d]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 text-[10px]">
                        <span className={`font-semibold whitespace-nowrap ${statusTextColor(evalRes.status)}`}>
                          {statusLabel}
                        </span>
                        <span className="text-ink-muted truncate">
                          {t.allocation.recommended}: {t.directions[evalRes.recommended]}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <hr className="border-line" />

        {/* 5. Furniture + Per-Item Indian Vastu Direction Allocation */}
        <section>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h2 className="text-xs font-semibold text-ink tracking-tight">
              05. {t.form.furniture}
            </h2>
            <button
              type="button"
              onClick={handleAutoAllocateAll}
              className="text-[11px] font-medium text-accent hover:text-accent-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.allocation.autoAllocate}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
            {FURNITURE_KEYS.map((item) => (
              <label
                key={item}
                className="flex items-center gap-2 text-xs text-ink cursor-pointer select-none py-1"
              >
                <input
                  type="checkbox"
                  checked={config.furniture.includes(item)}
                  onChange={() => toggleFurniture(item)}
                  className="w-4 h-4 rounded border-line accent-[#B05E29] cursor-pointer"
                />
                <span className="truncate">{t.furnitureLabels[item]}</span>
              </label>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={customFurnitureDraft}
              onChange={(e) => setCustomFurnitureDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomFurniture();
                }
              }}
              placeholder={t.form.customFurniturePlaceholder}
              className="flex-1 h-9 px-3 rounded-lg border border-line bg-white text-xs text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent"
            />
            <button
              type="button"
              onClick={addCustomFurniture}
              className="px-3.5 h-9 rounded-lg bg-surface-muted hover:bg-line text-xs font-medium text-ink transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.form.add}
            </button>
          </div>

          {/* Individual Item Indian Vastu Direction Allocators */}
          {selectedFurniture.length > 0 && (
            <div className="mt-4 pt-3 border-t border-line/70 space-y-2">
              <p className="text-[11px] font-semibold text-ink">
                {t.allocation.itemsSubtitle}
              </p>
              <p className="text-[11px] text-ink-muted leading-snug">
                {t.allocation.itemAllocHint}
              </p>
              <div className="divide-y divide-line/80">
                {selectedFurniture.map((item) => {
                  const isCustom = !FURNITURE_KEYS.includes(item as FurnitureKey);
                  const evalDefault = evaluateFurnitureAllocation(item, "West");
                  const chosenDir =
                    config.furnitureAllocations[item] || evalDefault.recommended;
                  const evalRes = evaluateFurnitureAllocation(item, chosenDir);
                  const statusLabel =
                    evalRes.status === "ideal"
                      ? t.allocation.idealTag
                      : evalRes.status === "attention"
                        ? t.allocation.avoidTag
                        : t.allocation.balancedTag;

                  return (
                    <div key={item} className="py-2 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-1.5">
                          <span className="text-xs font-medium text-ink truncate">
                            {getLocalizedItemLabel(item)}
                          </span>
                          {isCustom && (
                            <button
                              type="button"
                              onClick={() => removeCustomFurniture(item)}
                              className="text-ink-muted hover:text-alert cursor-pointer shrink-0"
                              aria-label={`Remove ${item}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <select
                          aria-label={`${item} ${t.allocation.directionLabel}`}
                          value={chosenDir}
                          onChange={(e) =>
                            setFurnitureDirection(item, e.target.value as Direction)
                          }
                          className="h-8 px-2 rounded-md border border-line bg-white text-[11px] font-medium text-ink focus:outline-none focus:border-accent shrink-0 cursor-pointer"
                        >
                          {ALL_DIRECTIONS.map((d) => (
                            <option key={d} value={d}>
                              {t.directions[d]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 text-[10px]">
                        <span className={`font-semibold whitespace-nowrap ${statusTextColor(evalRes.status)}`}>
                          {statusLabel}
                        </span>
                        <span className="text-ink-muted truncate" title={evalRes.tip}>
                          {t.allocation.recommended}: {t.directions[evalRes.recommended]}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <hr className="border-line" />

        {/* 6. Style Preference */}
        <section>
          <h2 className="text-xs font-semibold text-ink tracking-tight mb-2.5">
            06. {t.form.style}
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {STYLE_OPTIONS.map((st) => {
              const active = config.style === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => onChange({ ...config, style: st })}
                  className={`h-10 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer border ${
                    active
                      ? "bg-accent-soft border-accent text-accent"
                      : "bg-white border-line text-ink hover:border-ink-muted"
                  }`}
                >
                  {t.styles[st]}
                </button>
              );
            })}
          </div>
        </section>

        <hr className="border-line" />

        {/* 7. Optional Uploads (Supports Browse, Camera, Drag & Drop, Auto-Compression) */}
        <section className="space-y-4 pb-2">
          <div>
            <div className="flex items-baseline justify-between mb-2">
              <h2 className="text-xs font-semibold text-ink tracking-tight">
                07. {t.form.currentLayout}
              </h2>
              <span className="text-[11px] text-ink-muted">{t.form.optional}</span>
            </div>
            <input
              ref={layoutInputRef}
              type="file"
              accept="image/*,application/pdf,.heic,.heif,.jpg,.jpeg,.png,.webp,.bmp"
              className="sr-only"
              onChange={(e) =>
                handleFileUpload(e, true, onLayoutFileChange, setLayoutError, setLayoutBusy)
              }
            />
            <input
              ref={layoutCamRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) =>
                handleFileUpload(e, false, onLayoutFileChange, setLayoutError, setLayoutBusy)
              }
            />
            {layoutFile ? (
              <div className="rounded-lg border border-line bg-canvas/60 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {layoutFile.type === "application/pdf" ? (
                      <div className="w-12 h-12 rounded-md bg-accent-soft flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-accent" />
                      </div>
                    ) : (
                      <img
                        src={layoutFile.dataUrl}
                        alt={layoutFile.name}
                        className="w-12 h-12 rounded-md object-cover shrink-0 border border-line"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-ink truncate">{layoutFile.name}</p>
                      <p className="text-[10px] text-ideal inline-flex items-center gap-1 mt-0.5">
                        <CheckCircle2 className="w-3 h-3" />
                        Ready for Vastu analysis
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => layoutInputRef.current?.click()}
                      className="text-[11px] font-medium text-accent hover:text-accent-hover cursor-pointer whitespace-nowrap"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => onLayoutFileChange(null)}
                      className="text-[11px] text-ink-muted hover:text-alert cursor-pointer whitespace-nowrap"
                    >
                      {t.form.removeFile}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTarget("layout");
                }}
                onDragLeave={() => setDragTarget(null)}
                onDrop={(e) => handleDrop(e, "layout")}
                className={`rounded-lg border border-dashed p-3.5 text-center transition-colors ${
                  dragTarget === "layout"
                    ? "border-accent bg-accent-soft/50"
                    : "border-line bg-canvas/30 hover:border-accent/60"
                }`}
              >
                {layoutBusy ? (
                  <div className="py-2 flex items-center justify-center gap-2 text-xs text-ink-muted">
                    <Loader2 className="w-4 h-4 animate-spin text-accent" />
                    Processing photo...
                  </div>
                ) : (
                  <>
                    <p className="text-xs text-ink-muted mb-2.5">{t.form.uploadLayoutHint}</p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => layoutInputRef.current?.click()}
                        className="h-8 px-3 rounded-md bg-white border border-line hover:border-accent text-xs font-medium text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5 text-accent" />
                        Choose File
                      </button>
                      <button
                        type="button"
                        onClick={() => layoutCamRef.current?.click()}
                        className="h-8 px-3 rounded-md bg-surface-muted hover:bg-line text-xs font-medium text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Camera
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
            {layoutError && <p className="text-xs text-alert mt-1.5">{layoutError}</p>}
          </div>

          <div>
            <div className="flex items-baseline justify-between mb-2">
              <h2 className="text-xs font-semibold text-ink tracking-tight">
                08. {t.form.homePhoto}
              </h2>
              <span className="text-[11px] text-ink-muted">{t.form.optional}</span>
            </div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*,.heic,.heif,.jpg,.jpeg,.png,.webp,.bmp"
              className="sr-only"
              onChange={(e) =>
                handleFileUpload(e, false, onHomePhotoChange, setPhotoError, setPhotoBusy)
              }
            />
            <input
              ref={photoCamRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) =>
                handleFileUpload(e, false, onHomePhotoChange, setPhotoError, setPhotoBusy)
              }
            />
            {homePhoto ? (
              <div className="rounded-lg border border-line bg-canvas/60 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={homePhoto.dataUrl}
                      alt={homePhoto.name}
                      className="w-12 h-12 rounded-md object-cover shrink-0 border border-line"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-ink truncate">{homePhoto.name}</p>
                      <p className="text-[10px] text-ideal inline-flex items-center gap-1 mt-0.5">
                        <CheckCircle2 className="w-3 h-3" />
                        Photo attached
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="text-[11px] font-medium text-accent hover:text-accent-hover cursor-pointer whitespace-nowrap"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => onHomePhotoChange(null)}
                      className="text-[11px] text-ink-muted hover:text-alert cursor-pointer whitespace-nowrap"
                    >
                      {t.form.removeFile}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTarget("photo");
                }}
                onDragLeave={() => setDragTarget(null)}
                onDrop={(e) => handleDrop(e, "photo")}
                className={`rounded-lg border border-dashed p-3.5 text-center transition-colors ${
                  dragTarget === "photo"
                    ? "border-accent bg-accent-soft/50"
                    : "border-line bg-canvas/30 hover:border-accent/60"
                }`}
              >
                {photoBusy ? (
                  <div className="py-2 flex items-center justify-center gap-2 text-xs text-ink-muted">
                    <Loader2 className="w-4 h-4 animate-spin text-accent" />
                    Processing photo...
                  </div>
                ) : (
                  <>
                    <p className="text-xs text-ink-muted mb-2.5">{t.form.uploadPhotoHint}</p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="h-8 px-3 rounded-md bg-white border border-line hover:border-accent text-xs font-medium text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-accent" />
                        Choose Photo
                      </button>
                      <button
                        type="button"
                        onClick={() => photoCamRef.current?.click()}
                        className="h-8 px-3 rounded-md bg-surface-muted hover:bg-line text-xs font-medium text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Camera
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
            {photoError && <p className="text-xs text-alert mt-1.5">{photoError}</p>}
          </div>
        </section>
      </div>

      {/* Sticky Footer CTA */}
      <div className="px-6 py-4 border-t border-line bg-surface shrink-0">
        {errorMessage && (
          <p className="text-xs text-alert mb-2.5 leading-snug">{errorMessage}</p>
        )}
        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating}
          className="w-full h-11 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-65 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          {isGenerating && <Loader2 className="w-4 h-4 animate-spin" />}
          {isGenerating ? t.form.generatingReport : t.form.generateReport}
        </button>
      </div>
    </div>
  );
}
