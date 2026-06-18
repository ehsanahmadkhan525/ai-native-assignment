/**
 * Generates a large, realistic venue.json (~15,000 seats) so we can demonstrate
 * smooth rendering at scale. Run with: `pnpm generate-venue`.
 *
 * Layout: a grid of sections; each section is a block of rows x seats. Price
 * tiers increase toward the center of the arena; seat statuses are a weighted
 * random mix. A seeded RNG keeps output reproducible (stable git diffs).
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type { Row, Seat, SeatStatus, Section, Venue } from "../src/types";

// --- Layout configuration ---
const SECTION_COLS = 6; // sections across
const SECTION_ROWS = 5; // sections down  -> 30 sections
const ROWS_PER_SECTION = 20;
const SEATS_PER_ROW = 25; // 30 * 20 * 25 = 15,000 seats

const SEAT_DX = 16; // horizontal spacing between seats
const SEAT_DY = 16; // vertical spacing between rows
const SECTION_PAD = 12; // inner padding inside a section
const SECTION_GAP_X = 56; // gap between sections horizontally
const SECTION_GAP_Y = 64; // gap between sections vertically
const MARGIN = 40;

const SECTION_W = SEATS_PER_ROW * SEAT_DX + SECTION_PAD * 2;
const SECTION_H = ROWS_PER_SECTION * SEAT_DY + SECTION_PAD * 2;

// --- Seeded RNG (mulberry32) for reproducible output ---
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(42);

/** Weighted random seat status. */
function randomStatus(): SeatStatus {
  const r = rng();
  if (r < 0.72) return "available";
  if (r < 0.84) return "reserved";
  if (r < 0.96) return "sold";
  return "held";
}

/** Price tier 1..4 based on Chebyshev distance from the grid center. */
function tierFor(sectionCol: number, sectionRow: number): number {
  const cx = (SECTION_COLS - 1) / 2;
  const cy = (SECTION_ROWS - 1) / 2;
  const dist = Math.max(Math.abs(sectionCol - cx), Math.abs(sectionRow - cy));
  const maxDist = Math.max(cx, cy);
  const tier = 1 + Math.round((dist / maxDist) * 3); // 1 (center) .. 4 (edge)
  return Math.min(4, Math.max(1, tier));
}

function buildSection(sectionCol: number, sectionRow: number, index: number): Section {
  const id = `S${String(index + 1).padStart(2, "0")}`;
  const tier = tierFor(sectionCol, sectionRow);

  const rows: Row[] = [];
  for (let r = 0; r < ROWS_PER_SECTION; r++) {
    const seats: Seat[] = [];
    for (let c = 0; c < SEATS_PER_ROW; c++) {
      const col = c + 1;
      seats.push({
        id: `${id}-${r + 1}-${String(col).padStart(2, "0")}`,
        col,
        x: SECTION_PAD + c * SEAT_DX,
        y: SECTION_PAD + r * SEAT_DY,
        priceTier: tier,
        status: randomStatus(),
      });
    }
    rows.push({ index: r + 1, seats });
  }

  return {
    id,
    label: `Section ${id}`,
    transform: {
      x: MARGIN + sectionCol * (SECTION_W + SECTION_GAP_X),
      y: MARGIN + sectionRow * (SECTION_H + SECTION_GAP_Y),
      scale: 1,
    },
    rows,
  };
}

function buildVenue(): Venue {
  const sections: Section[] = [];
  let index = 0;
  for (let sr = 0; sr < SECTION_ROWS; sr++) {
    for (let sc = 0; sc < SECTION_COLS; sc++) {
      sections.push(buildSection(sc, sr, index));
      index++;
    }
  }

  const width = MARGIN * 2 + SECTION_COLS * SECTION_W + (SECTION_COLS - 1) * SECTION_GAP_X;
  const height = MARGIN * 2 + SECTION_ROWS * SECTION_H + (SECTION_ROWS - 1) * SECTION_GAP_Y;

  return {
    venueId: "arena-01",
    name: "Metropolis Arena",
    map: { width, height },
    sections,
  };
}

const venue = buildVenue();
const seatCount = venue.sections.reduce(
  (sum, s) => sum + s.rows.reduce((rs, r) => rs + r.seats.length, 0),
  0,
);

const outPath = fileURLToPath(new URL("../public/venue.json", import.meta.url));
writeFileSync(outPath, JSON.stringify(venue));
console.log(
  `Wrote ${seatCount} seats across ${venue.sections.length} sections ` +
    `(map ${venue.map.width}x${venue.map.height}) to ${outPath}`,
);
