import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { Venue } from "../types";
import { SeatLayer } from "./SeatLayer";
import { SEAT_RADIUS, type ColorMode } from "./seatColors";

interface SeatingMapProps {
  venue: Venue;
  selectedIds: ReadonlySet<string>;
  colorMode: ColorMode;
  labelById: Map<string, string>;
  onToggle: (id: string) => void;
  /** The "active" seat for keyboard navigation (aria-activedescendant). */
  focusedId: string | null;
  onFocusChange: (id: string) => void;
}

const MIN_SCALE = 0.2;
const MAX_SCALE = 4;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

type Dir = "left" | "right" | "up" | "down";

export function SeatingMap({
  venue,
  selectedIds,
  colorMode,
  labelById,
  onToggle,
  focusedId,
  onFocusChange,
}: SeatingMapProps) {
  const { width: mapW, height: mapH } = venue.map;
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  // --- Navigation index: built once per venue ---
  const nav = useMemo(() => {
    const order: string[] = [];
    const pos = new Map<string, { si: number; ri: number; ci: number }>();
    const coord = new Map<string, { x: number; y: number }>();
    venue.sections.forEach((s, si) => {
      s.rows.forEach((row, ri) => {
        row.seats.forEach((seat, ci) => {
          order.push(seat.id);
          pos.set(seat.id, { si, ri, ci });
          coord.set(seat.id, {
            x: s.transform.x + seat.x * s.transform.scale,
            y: s.transform.y + seat.y * s.transform.scale,
          });
        });
      });
    });
    const indexInOrder = new Map(order.map((id, i) => [id, i]));
    return { order, pos, coord, indexInOrder };
  }, [venue]);

  // The active seat: the user's focus, or the first seat as a starting point.
  const activeId = focusedId ?? nav.order[0] ?? null;

  const neighbor = useCallback(
    (id: string, dir: Dir): string => {
      if (dir === "left" || dir === "right") {
        const i = nav.indexInOrder.get(id) ?? 0;
        const ni = dir === "right" ? Math.min(i + 1, nav.order.length - 1) : Math.max(i - 1, 0);
        return nav.order[ni];
      }
      // up/down: move one row within the same section, keeping the column.
      const p = nav.pos.get(id);
      if (!p) return id;
      const rows = venue.sections[p.si].rows;
      const targetRi = dir === "down" ? p.ri + 1 : p.ri - 1;
      if (targetRi < 0 || targetRi >= rows.length) return id; // clamp at section edge
      const targetRow = rows[targetRi];
      const ci = Math.min(p.ci, targetRow.seats.length - 1);
      return targetRow.seats[ci].id;
    },
    [nav, venue],
  );

  const moveTo = useCallback(
    (id: string) => {
      onFocusChange(id);
      // Keep the active seat visible (manual, since focus stays on the grid).
      requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ block: "nearest", inline: "nearest" });
      });
    },
    [onFocusChange],
  );

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!activeId) return;
      switch (e.key) {
        case "ArrowRight":
          e.preventDefault();
          moveTo(neighbor(activeId, "right"));
          break;
        case "ArrowLeft":
          e.preventDefault();
          moveTo(neighbor(activeId, "left"));
          break;
        case "ArrowDown":
          e.preventDefault();
          moveTo(neighbor(activeId, "down"));
          break;
        case "ArrowUp":
          e.preventDefault();
          moveTo(neighbor(activeId, "up"));
          break;
        case "Home":
          e.preventDefault();
          moveTo(nav.order[0]);
          break;
        case "End":
          e.preventDefault();
          moveTo(nav.order[nav.order.length - 1]);
          break;
        case "Enter":
        case " ":
          e.preventDefault();
          onToggle(activeId);
          break;
      }
    },
    [activeId, neighbor, moveTo, nav.order, onToggle],
  );

  // Clicking a seat also makes it the active (keyboard) seat.
  const handleToggle = useCallback(
    (id: string) => {
      onFocusChange(id);
      onToggle(id);
    },
    [onFocusChange, onToggle],
  );

  // --- Zoom / fit ---
  const fitToViewport = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const fit = Math.min(vp.clientWidth / mapW, vp.clientHeight / mapH) * 0.98;
    setScale(clamp(fit, MIN_SCALE, MAX_SCALE));
  }, [mapW, mapH]);

  useLayoutEffect(() => {
    fitToViewport();
  }, [fitToViewport]);

  // Ctrl/Cmd + wheel = zoom toward cursor; plain wheel = native scroll (pan).
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = vp.getBoundingClientRect();
      const cursorX = e.clientX - rect.left;
      const cursorY = e.clientY - rect.top;
      setScale((prev) => {
        const next = clamp(prev * (e.deltaY < 0 ? 1.1 : 1 / 1.1), MIN_SCALE, MAX_SCALE);
        const ratio = next / prev;
        vp.scrollLeft = (vp.scrollLeft + cursorX) * ratio - cursorX;
        vp.scrollTop = (vp.scrollTop + cursorY) * ratio - cursorY;
        return next;
      });
    };
    vp.addEventListener("wheel", onWheel, { passive: false });
    return () => vp.removeEventListener("wheel", onWheel);
  }, []);

  const zoomBy = (factor: number) => setScale((s) => clamp(s * factor, MIN_SCALE, MAX_SCALE));

  const cursor = activeId ? nav.coord.get(activeId) : undefined;

  return (
    <div className="seating-map">
      <div className="seating-map__toolbar">
        <button type="button" onClick={() => zoomBy(1 / 1.2)} aria-label="Zoom out">
          −
        </button>
        <span className="seating-map__zoom">{Math.round(scale * 100)}%</span>
        <button type="button" onClick={() => zoomBy(1.2)} aria-label="Zoom in">
          +
        </button>
        <button type="button" onClick={fitToViewport}>
          Fit
        </button>
        <span className="seating-map__hint">
          Arrow keys to move · Enter to select · Ctrl/⌘ + scroll to zoom
        </span>
      </div>

      <div className="seating-map__viewport" ref={viewportRef}>
        <svg
          className="seating-map__svg"
          width={mapW * scale}
          height={mapH * scale}
          viewBox={`0 0 ${mapW} ${mapH}`}
          role="listbox"
          aria-multiselectable="true"
          aria-label={`${venue.name} seating map. Use arrow keys to move, Enter or Space to select.`}
          aria-activedescendant={activeId ?? undefined}
          tabIndex={0}
          onKeyDown={onKeyDown}
        >
          <SeatLayer
            sections={venue.sections}
            selectedIds={selectedIds}
            colorMode={colorMode}
            labelById={labelById}
            onToggle={handleToggle}
          />

          {/* Active-seat cursor. Lives outside SeatLayer so moving it doesn't
              re-render the 15k seats. pointer-events disabled so it never
              intercepts clicks. */}
          {cursor && (
            <circle
              className="seat-cursor"
              cx={cursor.x}
              cy={cursor.y}
              r={SEAT_RADIUS + 3}
              fill="none"
              pointerEvents="none"
            />
          )}
        </svg>
      </div>
    </div>
  );
}
