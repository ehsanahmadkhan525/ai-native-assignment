import type { SeatStatus } from "../types";

export type ColorMode = "status" | "tier";

export const SEAT_RADIUS = 5;

/** Fill colors by seat status. */
export const STATUS_FILL: Record<SeatStatus, string> = {
  available: "#2f9e54",
  reserved: "#d6a032",
  sold: "#9aa0a6",
  held: "#7b61ff",
};

/** Fill colors by price tier (used by the heat-map toggle). */
export const TIER_FILL: Record<number, string> = {
  1: "#6a0a3a",
  2: "#b81d6a",
  3: "#f55fa0",
  4: "#ffc2d6",
};
