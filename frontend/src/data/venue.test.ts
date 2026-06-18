import { describe, expect, it } from "vitest";

import type { Venue } from "../types";
import { countSeats, indexSeats, seatLabel } from "./loadVenue";
import { formatPrice, priceForTier } from "./pricing";

const venue: Venue = {
  venueId: "test",
  name: "Test Arena",
  map: { width: 100, height: 100 },
  sections: [
    {
      id: "A",
      label: "Lower Bowl A",
      transform: { x: 0, y: 0, scale: 1 },
      rows: [
        {
          index: 3,
          seats: [
            { id: "A-3-12", col: 12, x: 10, y: 10, priceTier: 1, status: "available" },
            { id: "A-3-13", col: 13, x: 20, y: 10, priceTier: 2, status: "sold" },
          ],
        },
      ],
    },
  ],
};

describe("venue data helpers", () => {
  it("counts every seat", () => {
    expect(countSeats(venue)).toBe(2);
  });

  it("indexes seats by id with section/row context", () => {
    const index = indexSeats(venue);
    const ref = index.get("A-3-12");
    expect(ref?.sectionLabel).toBe("Lower Bowl A");
    expect(ref?.rowIndex).toBe(3);
    expect(ref?.seat.col).toBe(12);
  });

  it("builds a human-friendly seat label", () => {
    const ref = indexSeats(venue).get("A-3-12")!;
    expect(seatLabel(ref)).toBe("Lower Bowl A · Row 3 · Seat 12");
  });
});

describe("pricing", () => {
  it("maps tiers to prices (tier 1 is most expensive)", () => {
    expect(priceForTier(1)).toBeGreaterThan(priceForTier(4));
    expect(priceForTier(99)).toBe(0); // unknown tier
  });

  it("formats money as USD", () => {
    expect(formatPrice(250)).toBe("$250.00");
  });
});
