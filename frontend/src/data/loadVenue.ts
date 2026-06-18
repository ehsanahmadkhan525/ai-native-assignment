import type { Seat, SeatRef, Venue } from "../types";

/**
 * Loads venue.json from the public folder (served at the site root by Vite).
 */
export async function loadVenue(url = "/venue.json"): Promise<Venue> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load venue data (HTTP ${res.status})`);
  }
  return (await res.json()) as Venue;
}

/**
 * Flattens the nested venue into a Map keyed by seat id, so any component can
 * resolve a seat id to its full section/row/seat context in O(1).
 */
export function indexSeats(venue: Venue): Map<string, SeatRef> {
  const index = new Map<string, SeatRef>();
  for (const section of venue.sections) {
    for (const row of section.rows) {
      for (const seat of row.seats) {
        index.set(seat.id, {
          seat,
          sectionId: section.id,
          sectionLabel: section.label,
          rowIndex: row.index,
        });
      }
    }
  }
  return index;
}

/** Total number of seats in the venue (used for the "N seats" header). */
export function countSeats(venue: Venue): number {
  let total = 0;
  for (const section of venue.sections) {
    for (const row of section.rows) {
      total += row.seats.length;
    }
  }
  return total;
}

/** Human-friendly seat label, e.g. "Lower Bowl A · Row 3 · Seat 12". */
export function seatLabel(ref: SeatRef): string {
  return `${ref.sectionLabel} · Row ${ref.rowIndex} · Seat ${ref.seat.col}`;
}

export type { Seat };
