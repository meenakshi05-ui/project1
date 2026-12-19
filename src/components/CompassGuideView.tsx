import { useState } from "react";
import { Compass } from "lucide-react";
import { TranslationPack } from "../i18n";
import { Direction, LanguageCode } from "../types";
import { VASTU_DIRECTION_GUIDE } from "../vastuLayout";

interface CompassGuideViewProps {
  t: TranslationPack;
  language: LanguageCode;
  mainDoorDirection: Direction;
  onSelectDoorDirection: (dir: Direction) => void;
}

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

export function CompassGuideView({
  t,
  language,
  mainDoorDirection,
  onSelectDoorDirection,
}: CompassGuideViewProps) {
  const [selected, setSelected] = useState<Direction>(mainDoorDirection);
  const selectedItem =
    VASTU_DIRECTION_GUIDE.find((d) => d.direction === selected) || VASTU_DIRECTION_GUIDE[0];

  return (
    <div className="h-full overflow-y-auto arch-scroll bg-canvas">
      <div className="max-w-4xl mx-auto px-6 sm:px-10 py-8">
        <div className="mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink">
            {t.compass.guideTitle}
          </h2>
          <p className="text-sm text-ink-muted mt-1.5 max-w-xl">
            {t.compass.guideSubtitle}
          </p>
        </div>

        {/* 3x3 Vastu Purusha Mandala Grid */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-8">
          {GRID_ORDER.map((cell) => {
            if (cell === "CENTER") {
              return (
                <div
                  key="CENTER"
                  className="bg-surface-muted border border-line rounded-xl p-4 sm:p-5 flex flex-col items-center justify-center text-center"
                >
                  <Compass className="w-6 h-6 text-accent mb-1.5" />
                  <p className="text-xs font-semibold text-ink">Brahmasthan</p>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    {t.directionCodes.CENTER}
                  </p>
                </div>
              );
            }

            const info = VASTU_DIRECTION_GUIDE.find((d) => d.direction === cell)!;
            const isActive = selected === cell;
            const isDoor = mainDoorDirection === cell;

            return (
              <button
                key={cell}
                type="button"
                onClick={() => setSelected(cell)}
                className={`text-left rounded-xl p-4 sm:p-5 border transition-colors cursor-pointer flex flex-col justify-between min-h-[126px] ${
                  isActive
                    ? "bg-surface border-accent shadow-[0_6px_18px_rgba(176,94,41,0.12)]"
                    : "bg-surface border-line hover:border-ink-muted"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-semibold" style={{ color: info.color }}>
                      {info.code} · {info.deg}°
                    </p>
                    <p className="text-sm font-semibold text-ink mt-0.5">
                      {t.directions[info.direction]}
                    </p>
                  </div>
                  {isDoor && (
                    <span className="text-[10px] font-medium text-accent whitespace-nowrap shrink-0">
                      {t.compass.doorArrow}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-ink-muted mt-2 leading-snug line-clamp-2">
                  {info.idealRooms[language]}
                </p>
              </button>
            );
          })}
        </div>

        {/* Selected Zone Detail */}
        <div className="bg-surface border border-line rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <p className="text-xs font-mono text-ink-muted tabular-nums">
              {selectedItem.code} · {selectedItem.deg}° · {selectedItem.sanskrit} ·{" "}
              {t.compass.element}: {selectedItem.element[language]}
            </p>
            <h3 className="font-display text-xl font-semibold text-ink">
              {t.directions[selectedItem.direction]}
            </h3>
            <p className="text-sm text-ink-muted leading-relaxed">
              {selectedItem.idealRooms[language]}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectDoorDirection(selectedItem.direction)}
            disabled={selectedItem.direction === mainDoorDirection}
            className="h-10 px-5 rounded-lg bg-accent hover:bg-accent-hover disabled:bg-surface-muted disabled:text-ink-muted text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {selectedItem.direction === mainDoorDirection
              ? t.compass.mainDoorNote
              : `${t.compass.doorArrow}: ${t.directions[selectedItem.direction]}`}
          </button>
        </div>
      </div>
    </div>
  );
}
