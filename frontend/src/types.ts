// Types mirroring the structure of public/venue.json.

export type SeatStatus = "available" | "reserved" | "sold" | "held";

export interface Seat {
  id: string;
  col: number;
  /** X position within the section's local coordinate space. */
  x: number;
  /** Y position within the section's local coordinate space. */
  y: number;
  priceTier: number;
  status: SeatStatus;
}

export interface Row {
  index: number;
  seats: Seat[];
}

/** Positions/scales a section within the overall map. Applied as an SVG transform. */
export interface SectionTransform {
  x: number;
  y: number;
  scale: number;
}

export interface Section {
  id: string;
  label: string;
  transform: SectionTransform;
  rows: Row[];
}

export interface VenueMap {
  width: number;
  height: number;
}

export interface Venue {
  venueId: string;
  name: string;
  map: VenueMap;
  sections: Section[];
}

/**
 * A seat plus the section/row context it lives in. Built once into a lookup map
 * so the summary and details panels can resolve a seat id to full info quickly.
 */
export interface SeatRef {
  seat: Seat;
  sectionId: string;
  sectionLabel: string;
  rowIndex: number;
}
