import { memo } from "react";

import type { Section } from "../types";
import { Seat } from "./Seat";
import type { ColorMode } from "./seatColors";

interface SeatLayerProps {
  sections: Section[];
  selectedIds: ReadonlySet<string>;
  colorMode: ColorMode;
  /** seat id -> precomputed accessible label. */
  labelById: Map<string, string>;
  onToggle: (id: string) => void;
}

/**
 * Renders every seat, grouped by section (each section gets one SVG <g> with the
 * section's transform applied). This component is memoized: panning and zooming
 * never change its props, so the 15k seats are NOT re-rendered during those
 * interactions — only the parent SVG's dimensions change.
 */
function SeatLayerComponent({
  sections,
  selectedIds,
  colorMode,
  labelById,
  onToggle,
}: SeatLayerProps) {
  return (
    <>
      {sections.map((section) => (
        <g
          key={section.id}
          transform={`translate(${section.transform.x}, ${section.transform.y}) scale(${section.transform.scale})`}
        >
          {section.rows.map((row) =>
            row.seats.map((seat) => (
              <Seat
                key={seat.id}
                seat={seat}
                selected={selectedIds.has(seat.id)}
                colorMode={colorMode}
                ariaLabel={labelById.get(seat.id) ?? seat.id}
                onToggle={onToggle}
              />
            )),
          )}
        </g>
      ))}
    </>
  );
}

export const SeatLayer = memo(SeatLayerComponent);
