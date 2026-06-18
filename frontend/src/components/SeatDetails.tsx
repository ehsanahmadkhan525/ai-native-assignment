import { seatLabel } from "../data/loadVenue";
import { formatPrice, priceForTier } from "../data/pricing";
import type { SeatRef } from "../types";

interface SeatDetailsProps {
  seatRef: SeatRef | null;
  selected: boolean;
}

/** Shows full details for the currently focused/clicked seat. */
export function SeatDetails({ seatRef, selected }: SeatDetailsProps) {
  if (!seatRef) {
    return (
      <section className="panel" aria-label="Seat details">
        <h2>Seat details</h2>
        <p className="muted">Click, hover, or arrow-key to a seat to see its details.</p>
      </section>
    );
  }

  const { seat, sectionLabel, rowIndex } = seatRef;
  return (
    <section className="panel" aria-label={`Details for ${seatLabel(seatRef)}`}>
      <h2>Seat details</h2>
      <dl className="details">
        <div>
          <dt>Section</dt>
          <dd>{sectionLabel}</dd>
        </div>
        <div>
          <dt>Row</dt>
          <dd>{rowIndex}</dd>
        </div>
        <div>
          <dt>Seat</dt>
          <dd>{seat.col}</dd>
        </div>
        <div>
          <dt>Price</dt>
          <dd>
            {formatPrice(priceForTier(seat.priceTier))} <span className="muted">(tier {seat.priceTier})</span>
          </dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            <span className={`status status--${seat.status}`}>{seat.status}</span>
            {selected && <span className="muted"> · in your selection</span>}
          </dd>
        </div>
      </dl>
    </section>
  );
}
