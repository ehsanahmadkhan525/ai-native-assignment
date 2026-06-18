import { formatPrice, priceForTier } from "../data/pricing";
import type { SeatStatus } from "../types";
import { STATUS_FILL, TIER_FILL, type ColorMode } from "./seatColors";

interface ColorControlsProps {
  colorMode: ColorMode;
  onToggle: () => void;
}

const STATUS_ORDER: SeatStatus[] = ["available", "reserved", "sold", "held"];
const TIERS = [1, 2, 3, 4];

/** Heat-map toggle (color by status vs. price tier) plus a matching legend. */
export function ColorControls({ colorMode, onToggle }: ColorControlsProps) {
  return (
    <section className="panel" aria-label="Color legend">
      <div className="panel__head">
        <h2>Legend</h2>
        <button
          type="button"
          className="link-btn"
          onClick={onToggle}
          aria-pressed={colorMode === "tier"}
        >
          {colorMode === "status" ? "Heat-map by price" : "Color by status"}
        </button>
      </div>

      <ul className="legend">
        {colorMode === "status"
          ? STATUS_ORDER.map((status) => (
              <li key={status}>
                <span className="legend__swatch" style={{ background: STATUS_FILL[status] }} />
                <span className="legend__label">{status}</span>
              </li>
            ))
          : TIERS.map((tier) => (
              <li key={tier}>
                <span className="legend__swatch" style={{ background: TIER_FILL[tier] }} />
                <span className="legend__label">
                  Tier {tier} · {formatPrice(priceForTier(tier))}
                </span>
              </li>
            ))}
      </ul>
    </section>
  );
}
