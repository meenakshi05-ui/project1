import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { TranslationPack } from "../i18n";
import {
  Direction,
  HomeType,
  StylePreference,
  VastuFormConfig,
} from "../types";
import {
  ALL_DIRECTIONS,
  DIRECTION_TO_CODE,
  VASTU_DIRECTION_GUIDE,
  buildAutoVastuAllocations,
  evaluateRoomAllocation,
  formatAreaSqFt,
  formatRatio,
  getBuildingTypeInsight,
  getDefaultRoomDirection,
  getRoomSlots,
} from "../vastuLayout";

interface PageOneSetupProps {
  t: TranslationPack;
  config: VastuFormConfig;
  onChange: (next: VastuFormConfig) => void;
  onReset: () => void;
  onContinueToRoom3D: () => void;
}

const HOME_TYPES: HomeType[] = [
  "Apartment",
  "Single floor",
  "Double floor",
  "Office",
  "Shop",
];

const STYLES: StylePreference[] = ["Modern", "Minimalist", "Traditional", "Luxury"];

const GRID_ORDER: Array<Direction | "CENTER"> = [
  "North-West",
  "North",
  "North-East",
  "West",
  "CENTER",
  "East",
  "South-West",
  "South",
  "South-East",
];

export function PageOneSetup({
  t,
  config,
  onChange,
  onReset,
  onContinueToRoom3D,
}: PageOneSetupProps) {
  const [customRoomInput, setCustomRoomInput] = useState("");

  const roomSlots = useMemo(() => getRoomSlots(config), [config]);

  const roomSummaries = useMemo(() => {
    const typeCounts: Record<string, number> = {};
    return roomSlots.map((slot) => {
      const idx = typeCounts[slot.roomType] || 0;
      typeCounts[slot.roomType] = idx + 1;
      const assignedDir =
        config.roomAllocations[slot.key] || getDefaultRoomDirection(slot, idx);
      const evaluation = evaluateRoomAllocation(slot.roomType, assignedDir);
      const dirInfo = VASTU_DIRECTION_GUIDE.find((d) => d.direction === assignedDir);
      return {
        slot,
        assignedDir,
        evaluation,
        sanskrit: dirInfo?.sanskrit || "",
      };
    });
  }, [roomSlots, config.roomAllocations]);

  const idealCount = roomSummaries.filter((r) => r.evaluation.status === "ideal").length;
  const attentionCount = roomSummaries.filter((r) => r.evaluation.status === "attention").length;

  const buildingInsight = useMemo(
    () =>
      getBuildingTypeInsight(
        config.customHomeType.trim() || config.homeType,
        config.mainDoorDirection,
        config.length,
        config.width
      ),
    [config.customHomeType, config.homeType, config.mainDoorDirection, config.length, config.width]
  );

  const updateRoomCount = (
    key: keyof VastuFormConfig["rooms"],
    delta: number
  ) => {
    const min = key === "hall" ? 1 : 0;
    const nextVal = Math.max(min, Math.min(8, config.rooms[key] + delta));
    const nextConfig: VastuFormConfig = {
      ...config,
      rooms: { ...config.rooms, [key]: nextVal },
      roomAllocations: { ...config.roomAllocations },
    };
    const nextSlots = getRoomSlots(nextConfig);
    const typeCounts: Record<string, number> = {};
    nextSlots.forEach((slot) => {
      const idx = typeCounts[slot.roomType] || 0;
      typeCounts[slot.roomType] = idx + 1;
      if (!nextConfig.roomAllocations[slot.key]) {
        nextConfig.roomAllocations[slot.key] = getDefaultRoomDirection(slot, idx);
      }
    });
    onChange(nextConfig);
  };

  const addCustomRoom = () => {
    const clean = customRoomInput.trim();
    if (!clean || config.customRooms.includes(clean)) return;
    const nextConfig: VastuFormConfig = {
      ...config,
      customRooms: [...config.customRooms, clean],
      roomAllocations: { ...config.roomAllocations },
    };
    const addedSlot = getRoomSlots(nextConfig).find((s) => s.key === `custom_${clean}`);
    if (addedSlot) {
      nextConfig.roomAllocations[addedSlot.key] = getDefaultRoomDirection(addedSlot, 0);
    }
    setCustomRoomInput("");
    onChange(nextConfig);
  };

  const removeCustomRoom = (name: string) => {
    const nextAlloc = { ...config.roomAllocations };
    delete nextAlloc[`custom_${name}`];
    onChange({
      ...config,
      customRooms: config.customRooms.filter((r) => r !== name),
      roomAllocations: nextAlloc,
    });
  };

  const toggleWindow = (dir: Direction) => {
    const has = config.windows.includes(dir);
    onChange({
      ...config,
      windows: has
        ? config.windows.filter((d) => d !== dir)
        : [...config.windows, dir],
    });
  };

  const applyBestVastu = () => {
    const auto = buildAutoVastuAllocations(config);
    onChange({
      ...config,
      roomAllocations: auto.roomAllocations,
      furnitureAllocations: auto.furnitureAllocations,
    });
  };

  const updateRoomDirection = (roomKey: string, direction: Direction) => {
    onChange({
      ...config,
      roomAllocations: {
        ...config.roomAllocations,
        [roomKey]: direction,
      },
    });
  };

  return (
    <div className="h-full overflow-y-auto arch-scroll bg-canvas">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-6 sm:py-8">
        {/* Page Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <p className="text-xs font-mono text-accent mb-1">Step 1 of 3</p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
              {t.hero.title} <span className="text-accent">{t.hero.titleAccent}</span>
            </h1>
            <p className="text-sm text-ink-muted mt-1 max-w-2xl">
              Enter your building type, size, main door direction, and rooms to get authentic Indian Vastu directions for every room.
            </p>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="self-start sm:self-auto h-9 px-3.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium text-ink-muted hover:text-ink inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.form.reset}
          </button>
        </div>

        {/* Two-Column Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Building & Rooms Input Form */}
          <div className="lg:col-span-5 space-y-5">
            {/* Building Type */}
            <section className="bg-surface border border-line rounded-xl p-5">
              <h2 className="text-sm font-semibold text-ink mb-3">
                01. {t.form.homeType}
              </h2>
              <select
                value={config.homeType}
                onChange={(e) =>
                  onChange({ ...config, homeType: e.target.value as HomeType })
                }
                className="w-full h-10 px-3 rounded-lg border border-line bg-canvas/40 text-sm text-ink focus:outline-none focus:border-accent"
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
                className="mt-2.5 w-full h-10 px-3 rounded-lg border border-line bg-canvas/40 text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent"
              />
            </section>

            {/* Dimensions */}
            <section className="bg-surface border border-line rounded-xl p-5">
              <div className="flex items-baseline justify-between mb-3">
                <h2 className="text-sm font-semibold text-ink">
                  02. {t.form.dimensions}
                </h2>
                <span className="text-xs font-mono text-ink-muted tabular-nums">
                  {formatAreaSqFt(config.length, config.width)} · {formatRatio(config.length, config.width)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs text-ink-muted block mb-1">
                    {t.form.length} (ft)
                  </span>
                  <input
                    type="number"
                    min={12}
                    max={250}
                    value={config.length}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        length: Math.max(12, Math.min(250, Number(e.target.value) || 12)),
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-line bg-canvas/40 text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-accent"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-ink-muted block mb-1">
                    {t.form.width} (ft)
                  </span>
                  <input
                    type="number"
                    min={12}
                    max={250}
                    value={config.width}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        width: Math.max(12, Math.min(250, Number(e.target.value) || 12)),
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-line bg-canvas/40 text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-accent"
                  />
                </label>
              </div>
            </section>

            {/* Main Door & Windows */}
            <section className="bg-surface border border-line rounded-xl p-5">
              <h2 className="text-sm font-semibold text-ink mb-3">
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
                className="w-full h-10 px-3 rounded-lg border border-line bg-canvas/40 text-sm text-ink focus:outline-none focus:border-accent mb-4"
              >
                {ALL_DIRECTIONS.map((dir) => (
                  <option key={dir} value={dir}>
                    {t.directions[dir]} ({DIRECTION_TO_CODE[dir]})
                  </option>
                ))}
              </select>

              <p className="text-xs font-medium text-ink-muted mb-2">
                {t.form.windows}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {ALL_DIRECTIONS.map((dir) => {
                  const checked = config.windows.includes(dir);
                  return (
                    <label
                      key={dir}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        checked
                          ? "bg-accent-soft/70 border-accent/45 text-ink font-medium"
                          : "bg-canvas/30 border-line text-ink-muted hover:text-ink"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleWindow(dir)}
                        className="accent-[#B05E29]"
                      />
                      <span className="truncate">{t.directions[dir]}</span>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Rooms Selection */}
            <section className="bg-surface border border-line rounded-xl p-5">
              <h2 className="text-sm font-semibold text-ink mb-3">
                04. {t.form.rooms}
              </h2>
              <div className="space-y-2.5">
                {(
                  [
                    { key: "hall", label: t.form.hall, min: 1 },
                    { key: "bedroom", label: t.form.bedroom, min: 0 },
                    { key: "kitchen", label: t.form.kitchen, min: 0 },
                    { key: "bathroom", label: t.form.bathroom, min: 0 },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between px-3 py-2 rounded-lg border border-line bg-canvas/35"
                  >
                    <span className="text-sm text-ink">{item.label}</span>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => updateRoomCount(item.key, -1)}
                        disabled={config.rooms[item.key] <= item.min}
                        className="w-7 h-7 rounded-md border border-line bg-surface flex items-center justify-center text-ink hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                        aria-label={`Decrease ${item.label}`}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-5 text-center text-sm font-mono font-semibold tabular-nums text-ink">
                        {config.rooms[item.key]}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateRoomCount(item.key, 1)}
                        disabled={config.rooms[item.key] >= 8}
                        className="w-7 h-7 rounded-md border border-line bg-surface flex items-center justify-center text-ink hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                        aria-label={`Increase ${item.label}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Custom Room */}
              <div className="mt-3.5 flex gap-2">
                <input
                  type="text"
                  value={customRoomInput}
                  onChange={(e) => setCustomRoomInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomRoom();
                    }
                  }}
                  placeholder={t.form.customRoomPlaceholder}
                  className="flex-1 h-9 px-3 rounded-lg border border-line bg-canvas/40 text-xs text-ink placeholder:text-ink-muted/70 focus:outline-none focus:border-accent"
                />
                <button
                  type="button"
                  onClick={addCustomRoom}
                  className="h-9 px-3.5 rounded-lg bg-ink hover:bg-accent text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  {t.form.add}
                </button>
              </div>

              {config.customRooms.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {config.customRooms.map((cr) => (
                    <span
                      key={cr}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-line bg-canvas/50 text-xs text-ink"
                    >
                      {cr}
                      <button
                        type="button"
                        onClick={() => removeCustomRoom(cr)}
                        className="text-ink-muted hover:text-alert cursor-pointer"
                        aria-label={`Remove ${cr}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Quick Style Picker */}
              <div className="mt-5 pt-4 border-t border-line">
                <p className="text-xs font-medium text-ink-muted mb-2">
                  05. {t.form.style}
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {STYLES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onChange({ ...config, style: st })}
                      className={`h-8 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        config.style === st
                          ? "bg-accent-soft border-accent text-accent"
                          : "bg-canvas/40 border-line text-ink-muted hover:text-ink"
                      }`}
                    >
                      {t.styles[st]}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT: Calculated Indian Vastu Direction for Each Room */}
          <div className="lg:col-span-7 space-y-5">
            {/* Building Summary & Auto-Apply Bar */}
            <section className="bg-surface border border-line rounded-xl p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                <div>
                  <h2 className="font-display text-xl font-semibold text-ink">
                    Recommended Vastu Directions
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
                    {config.customHomeType.trim() || t.homeTypes[config.homeType]} ·{" "}
                    {config.length}′ × {config.width}′ · Door:{" "}
                    {t.directions[config.mainDoorDirection]} · {idealCount}/{roomSummaries.length} ideal
                    {attentionCount > 0 ? ` · ${attentionCount} need adjustment` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={applyBestVastu}
                  className="h-9 px-3.5 rounded-lg bg-accent-soft hover:bg-accent hover:text-white border border-accent/30 text-accent text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {t.allocation.autoAllocate}
                </button>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">
                {buildingInsight}
              </p>
            </section>

            {/* 3x3 Vastu Mandala Visual Map showing each selected room */}
            <section className="bg-surface border border-line rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold text-ink">
                  Vastu Mandala Floor Map (North at Top)
                </h3>
                <span className="text-[11px] font-mono text-ink-muted">
                  Main Door: {DIRECTION_TO_CODE[config.mainDoorDirection]}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {GRID_ORDER.map((cell) => {
                  if (cell === "CENTER") {
                    return (
                      <div
                        key="CENTER"
                        className="rounded-lg border border-dashed border-line bg-surface-muted/70 p-3 flex flex-col items-center justify-center text-center min-h-[96px]"
                      >
                        <Compass className="w-4 h-4 text-accent mb-1" />
                        <span className="text-xs font-semibold text-ink">Brahmasthan</span>
                        <span className="text-[10px] text-ink-muted mt-0.5">
                          Keep Open & Light
                        </span>
                      </div>
                    );
                  }
                  const info = VASTU_DIRECTION_GUIDE.find((d) => d.direction === cell)!;
                  const roomsHere = roomSummaries.filter((r) => r.assignedDir === cell);
                  const isDoor = config.mainDoorDirection === cell;
                  return (
                    <div
                      key={cell}
                      className={`rounded-lg border p-2.5 min-h-[96px] flex flex-col justify-between transition-colors ${
                        isDoor
                          ? "border-accent bg-accent-soft/35"
                          : roomsHere.length > 0
                            ? "border-line bg-canvas/45"
                            : "border-line/70 bg-surface"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="text-[11px] font-mono font-semibold"
                          style={{ color: info.color }}
                        >
                          {info.code} · {info.sanskrit}
                        </span>
                        {isDoor && (
                          <span className="text-[10px] font-medium text-accent whitespace-nowrap">
                            Door
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 space-y-1">
                        {roomsHere.length === 0 ? (
                          <p className="text-[10px] text-ink-muted/65">Open / Light</p>
                        ) : (
                          roomsHere.map((r) => (
                            <div
                              key={r.slot.key}
                              className="text-[11px] font-medium text-ink flex items-center justify-between gap-1"
                            >
                              <span className="truncate">{r.slot.label}</span>
                              <span
                                className="text-[10px] shrink-0"
                                style={{
                                  color:
                                    r.evaluation.status === "ideal"
                                      ? "#2D6A4F"
                                      : r.evaluation.status === "attention"
                                        ? "#A43030"
                                        : "#A46218",
                                }}
                              >
                                {r.evaluation.status === "ideal"
                                  ? "Ideal"
                                  : r.evaluation.status === "attention"
                                    ? "Adjust"
                                    : "OK"}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Room-by-Room Direction Table */}
            <section className="bg-surface border border-line rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-line">
                <h3 className="text-sm font-semibold text-ink">
                  Direction Allocation for Each Room ({roomSummaries.length})
                </h3>
              </div>
              <div className="divide-y divide-line">
                {roomSummaries.map(({ slot, assignedDir, evaluation, sanskrit }) => (
                  <div
                    key={slot.key}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-ink">
                          {slot.label}
                        </span>
                        <span className="text-xs text-ink-muted">·</span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            evaluation.status === "ideal"
                              ? "text-ideal"
                              : evaluation.status === "attention"
                                ? "text-alert"
                                : "text-warn"
                          }`}
                        >
                          {evaluation.status === "ideal" ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : evaluation.status === "attention" ? (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          ) : null}
                          {evaluation.status === "ideal"
                            ? t.allocation.idealTag
                            : evaluation.status === "attention"
                              ? t.allocation.avoidTag
                              : t.allocation.balancedTag}
                        </span>
                        {evaluation.status !== "ideal" && (
                          <span className="text-[11px] text-ink-muted">
                            ({t.allocation.recommended}: {t.directions[evaluation.recommended]})
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                        {sanskrit ? `${sanskrit} — ` : ""}
                        {evaluation.tip}
                      </p>
                    </div>

                    <select
                      aria-label={`Direction for ${slot.label}`}
                      value={assignedDir}
                      onChange={(e) =>
                        updateRoomDirection(slot.key, e.target.value as Direction)
                      }
                      className="h-9 sm:w-48 px-2.5 rounded-lg border border-line bg-canvas/40 text-xs font-medium text-ink focus:outline-none focus:border-accent shrink-0 cursor-pointer"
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
            </section>

            {/* Primary CTA to Page 2 */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pb-8">
              <button
                type="button"
                onClick={onContinueToRoom3D}
                className="h-12 px-6 rounded-xl bg-accent hover:bg-accent-hover text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-[0_6px_18px_rgba(176,94,41,0.22)]"
              >
                <span>Next: Select Room, Furniture & 3D View</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
