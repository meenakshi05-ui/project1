import { useEffect, useState } from "react";
import { Compass, Navigation, X } from "lucide-react";
import { TranslationPack } from "../i18n";
import { Direction, LanguageCode } from "../types";
import { DIRECTION_DEG, VASTU_DIRECTION_GUIDE } from "../vastuLayout";

interface CornerCompassProps {
  language: LanguageCode;
  t: TranslationPack;
  mainDoorDirection: Direction;
  onSelectDoorDirection?: (dir: Direction) => void;
  className?: string;
}

export function CornerCompass({
  language,
  t,
  mainDoorDirection,
  onSelectDoorDirection,
  className = "",
}: CornerCompassProps) {
  const [expanded, setExpanded] = useState(false);
  const [selectedDir, setSelectedDir] = useState<Direction>(mainDoorDirection);
  const [liveActive, setLiveActive] = useState(false);
  const [deviceHeading, setDeviceHeading] = useState<number>(0);
  const [sensorNote, setSensorNote] = useState<string>("");

  useEffect(() => {
    setSelectedDir(mainDoorDirection);
  }, [mainDoorDirection]);

  useEffect(() => {
    if (!liveActive) {
      setDeviceHeading(0);
      return;
    }

    const handleOrientation = (ev: DeviceOrientationEvent) => {
      const webkitHeading = (ev as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === "number" && !Number.isNaN(webkitHeading)) {
        setDeviceHeading(webkitHeading);
      } else if (typeof ev.alpha === "number") {
        setDeviceHeading((360 - ev.alpha) % 360);
      }
    };

    window.addEventListener("deviceorientation", handleOrientation, true);
    return () => {
      window.removeEventListener("deviceorientation", handleOrientation, true);
    };
  }, [liveActive]);

  const toggleLiveSensor = async () => {
    setSensorNote("");
    if (liveActive) {
      setLiveActive(false);
      return;
    }
    if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) {
      setSensorNote(t.compass.unavailable);
      return;
    }
    const devOrientation = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<string>;
    };
    if (typeof devOrientation.requestPermission === "function") {
      try {
        const perm = await devOrientation.requestPermission();
        if (perm !== "granted") {
          setSensorNote(t.compass.unavailable);
          return;
        }
      } catch {
        setSensorNote(t.compass.unavailable);
        return;
      }
    }
    setLiveActive(true);
  };

  const doorAngle = DIRECTION_DEG[mainDoorDirection];
  const selectedInfo =
    VASTU_DIRECTION_GUIDE.find((d) => d.direction === selectedDir) || VASTU_DIRECTION_GUIDE[0];

  return (
    <div className={`select-none ${className}`}>
      <div className="bg-surface/95 border border-line rounded-xl shadow-[0_8px_24px_rgba(29,33,30,0.08)] p-2.5 w-[148px]">
        <div className="flex items-center justify-between gap-1 mb-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <Compass className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="text-[11px] font-semibold text-ink truncate">
              {t.directionCodes[selectedInfo.code]}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-[11px] font-medium text-ink-muted hover:text-accent transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {expanded ? t.compass.collapse : t.compass.expand}
          </button>
        </div>

        {/* SVG Architectural Compass Rose */}
        <div className="relative w-[126px] h-[126px] mx-auto">
          <svg
            viewBox="0 0 140 140"
            className="w-full h-full"
            aria-label={t.compass.title}
          >
            {/* Outer brass drafting ring */}
            <circle cx="70" cy="70" r="66" fill="#FAF8F4" stroke="#D8D1C6" strokeWidth="1.5" />
            <circle cx="70" cy="70" r="54" fill="none" stroke="#E8E3DA" strokeWidth="1" strokeDasharray="2 3" />

            {/* Rotatable dial driven by device orientation when live */}
            <g transform={`rotate(${-deviceHeading} 70 70)`} style={{ transition: "transform 180ms ease-out" }}>
              {/* Degree ticks */}
              {Array.from({ length: 24 }).map((_, i) => {
                const angle = i * 15;
                const rad = ((angle - 90) * Math.PI) / 180;
                const major = angle % 45 === 0;
                const r1 = major ? 58 : 61;
                const r2 = 65;
                return (
                  <line
                    key={angle}
                    x1={70 + Math.cos(rad) * r1}
                    y1={70 + Math.sin(rad) * r1}
                    x2={70 + Math.cos(rad) * r2}
                    y2={70 + Math.sin(rad) * r2}
                    stroke={angle === 0 ? "#B05E29" : major ? "#7E786F" : "#CFC8BC"}
                    strokeWidth={major ? 1.5 : 1}
                  />
                );
              })}

              {/* 8-point subtle star lines */}
              {VASTU_DIRECTION_GUIDE.map((item) => {
                const rad = ((item.deg - 90) * Math.PI) / 180;
                const x2 = 70 + Math.cos(rad) * 32;
                const y2 = 70 + Math.sin(rad) * 32;
                const isSelected = item.direction === selectedDir;
                return (
                  <line
                    key={`l-${item.code}`}
                    x1="70"
                    y1="70"
                    x2={x2}
                    y2={y2}
                    stroke={isSelected ? item.color : "#DED8CE"}
                    strokeWidth={isSelected ? 1.8 : 0.9}
                  />
                );
              })}

              {/* Main Door direction pointer arrow */}
              <g transform={`rotate(${doorAngle} 70 70)`}>
                <polygon points="70,22 64.5,34 75.5,34" fill="#B05E29" />
                <line x1="70" y1="33" x2="70" y2="70" stroke="#B05E29" strokeWidth="2" />
              </g>

              {/* True North subtle cap needle */}
              <polygon points="70,12 66.5,20 73.5,20" fill="#1D211E" />

              {/* Center pivot */}
              <circle cx="70" cy="70" r="4" fill="#1D211E" />
              <circle cx="70" cy="70" r="1.5" fill="#FAF8F4" />

              {/* Clickable Direction Labels */}
              {VASTU_DIRECTION_GUIDE.map((item) => {
                const rad = ((item.deg - 90) * Math.PI) / 180;
                const rx = 70 + Math.cos(rad) * 44;
                const ry = 70 + Math.sin(rad) * 44;
                const isDoor = item.direction === mainDoorDirection;
                const isSel = item.direction === selectedDir;
                return (
                  <g
                    key={item.code}
                    className="cursor-pointer"
                    onClick={() => {
                      setSelectedDir(item.direction);
                      setExpanded(true);
                    }}
                  >
                    <circle cx={rx} cy={ry} r="10" fill={isSel ? item.color : "transparent"} opacity={isSel ? 0.16 : 0} />
                    <text
                      x={rx}
                      y={ry + 3.5}
                      textAnchor="middle"
                      fontSize={item.deg % 90 === 0 ? "9.5" : "7.5"}
                      fontWeight={isDoor || item.code === "N" || isSel ? "700" : "500"}
                      fill={isDoor ? "#B05E29" : item.code === "N" ? "#1D211E" : "#58605A"}
                      style={{ fontFamily: "IBM Plex Mono, monospace" }}
                    >
                      {item.code}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        <div className="mt-1.5 pt-1.5 border-t border-line flex items-center justify-between text-[10px] text-ink-muted">
          <span className="truncate font-mono tabular-nums">
            {t.compass.doorArrow}: {doorAngle}°
          </span>
          <span className="font-medium text-accent whitespace-nowrap shrink-0">
            {t.directionCodes[VASTU_DIRECTION_GUIDE.find((d) => d.direction === mainDoorDirection)?.code ?? "E"]}
          </span>
        </div>
      </div>

      {/* Expandable Direction Inspector Card */}
      {expanded && (
        <div className="mt-2 bg-surface border border-line rounded-xl shadow-[0_12px_32px_rgba(29,33,30,0.12)] p-3.5 w-[264px] text-xs">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <p className="font-semibold text-ink text-sm leading-tight">
                {t.directions[selectedInfo.direction]}
              </p>
              <p className="text-[11px] text-ink-muted mt-0.5 font-mono tabular-nums">
                {selectedInfo.deg}° · {selectedInfo.sanskrit} · {selectedInfo.element[language]}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="text-ink-muted hover:text-ink p-0.5 cursor-pointer"
              aria-label={t.compass.collapse}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-[11px] font-medium text-ink-muted mb-1">{t.compass.idealRooms}</p>
          <p className="text-xs text-ink leading-relaxed mb-3">
            {selectedInfo.idealRooms[language]}
          </p>

          {/* Mini 8-direction selector row */}
          <div className="grid grid-cols-4 gap-1 mb-3">
            {VASTU_DIRECTION_GUIDE.map((d) => (
              <button
                key={d.code}
                type="button"
                onClick={() => setSelectedDir(d.direction)}
                className={`py-1 rounded text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                  selectedDir === d.direction
                    ? "bg-ink text-white"
                    : "bg-surface-muted text-ink-muted hover:text-ink"
                }`}
              >
                {d.code}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-line">
            {onSelectDoorDirection && selectedDir !== mainDoorDirection ? (
              <button
                type="button"
                onClick={() => onSelectDoorDirection(selectedDir)}
                className="text-[11px] font-medium text-accent hover:text-accent-hover transition-colors whitespace-nowrap cursor-pointer"
              >
                {t.compass.doorArrow}: {t.directionCodes[selectedInfo.code]}
              </button>
            ) : (
              <span className="text-[11px] text-ink-muted truncate">
                {t.compass.mainDoorNote}
              </span>
            )}

            <button
              type="button"
              onClick={toggleLiveSensor}
              className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                liveActive ? "text-ideal" : "text-ink-muted hover:text-ink"
              }`}
            >
              <Navigation className="w-3 h-3" />
              {liveActive ? t.compass.stopHeading : t.compass.liveHeading}
            </button>
          </div>
          {sensorNote && <p className="text-[11px] text-alert mt-2">{sensorNote}</p>}
        </div>
      )}
    </div>
  );
}
