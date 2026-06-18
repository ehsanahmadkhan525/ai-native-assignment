import { seatLabel } from "../data/loadVenue";
import { formatPrice, priceForTier } from "../data/pricing";
import type { SeatRef } from "../types";

interface SelectionSummaryProps {
  seats: SeatRef[];
  max: number;
  onRemove: (id: string) => void;
  onClear: () => void;
}

/** Live list of selected seats with a running subtotal. */
export function SelectionSummary({ seats, max, onRemove, onClear }: SelectionSummaryProps) {
  const subtotal = seats.reduce((sum, ref) => sum + priceForTier(ref.seat.priceTier), 0);

  return (
    <section className="panel" aria-label="Your selection">
      <div className="panel__head">
        <h2>
          Your selection <span className="muted">({seats.length}/{max})</span>
        </h2>
        {seats.length > 0 && (
          <button type="button" className="link-btn" onClick={onClear}>
            Clear all
          </button>
        )}
      </div>

      {seats.length === 0 ? (
        <p className="muted">No seats selected yet. Pick up to {max}.</p>
      ) : (
        <ul className="summary-list">
          {seats.map((ref) => (
            <li key={ref.seat.id}>
              <span className="summary-list__label">{seatLabel(ref)}</span>
              <span className="summary-list__price">
                {formatPrice(priceForTier(ref.seat.priceTier))}
              </span>
              <button
                type="button"
                className="summary-list__remove"
                aria-label={`Remove ${seatLabel(ref)}`}
                onClick={() => onRemove(ref.seat.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="summary-total">
        <span>Subtotal</span>
        <strong>{formatPrice(subtotal)}</strong>
      </div>
    </section>
  );
}
