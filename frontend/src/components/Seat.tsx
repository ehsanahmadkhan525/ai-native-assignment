import { memo } from "react";

import type { Seat as SeatModel } from "../types";
import { SEAT_RADIUS, STATUS_FILL, TIER_FILL, type ColorMode } from "./seatColors";

interface SeatProps {
  seat: SeatModel;
  selected: boolean;
  colorMode: ColorMode;
  /** Precomputed accessible label (stable, so memo holds). */
  ariaLabel: string;
  onToggle: (id: string) => void;
}

function SeatComponent({ seat, selected, colorMode, ariaLabel, onToggle }: SeatProps) {
  const isAvailable = seat.status === "available";
  const baseFill = colorMode === "tier" ? (TIER_FILL[seat.priceTier] ?? "#ccc") : STATUS_FILL[seat.status];

  return (
    <circle
      // The DOM id == seat id lets the grid focus seats by id and target them
      // with aria-activedescendant (added with keyboard nav).
      id={seat.id}
      className="seat"
      cx={seat.x}
      cy={seat.y}
      r={SEAT_RADIUS}
      fill={selected ? "#1a73e8" : baseFill}
      stroke={selected ? "#0b3d91" : "rgba(0,0,0,0.35)"}
      strokeWidth={selected ? 2.5 : 0.5}
      role="option"
      aria-label={ariaLabel}
      aria-selected={selected}
      aria-disabled={!isAvailable && !selected}
      onClick={() => onToggle(seat.id)}
    />
  );
}

// Memoized: with stable props, a seat only re-renders when its OWN selection or
// the color mode changes — not when other seats change or the map pans/zooms.
export const Seat = memo(SeatComponent);
