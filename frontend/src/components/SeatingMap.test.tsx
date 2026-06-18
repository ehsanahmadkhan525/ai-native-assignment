import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Venue } from "../types";
import { SeatingMap } from "./SeatingMap";

const venue: Venue = {
  venueId: "t",
  name: "Test Arena",
  map: { width: 200, height: 200 },
  sections: [
    {
      id: "A",
      label: "A",
      transform: { x: 0, y: 0, scale: 1 },
      rows: [
        {
          index: 1,
          seats: [
            { id: "A-1-01", col: 1, x: 10, y: 10, priceTier: 1, status: "available" },
            { id: "A-1-02", col: 2, x: 30, y: 10, priceTier: 1, status: "available" },
          ],
        },
      ],
    },
  ],
};

const labelById = new Map([
  ["A-1-01", "Seat 1"],
  ["A-1-02", "Seat 2"],
]);

function renderMap(overrides: Partial<Parameters<typeof SeatingMap>[0]> = {}) {
  const props = {
    venue,
    selectedIds: new Set<string>(),
    colorMode: "status" as const,
    labelById,
    onToggle: vi.fn(),
    focusedId: null,
    onFocusChange: vi.fn(),
    ...overrides,
  };
  render(<SeatingMap {...props} />);
  return props;
}

describe("SeatingMap", () => {
  it("renders one option per seat inside a listbox", () => {
    renderMap();
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(2);
    expect(screen.getByRole("option", { name: "Seat 1" })).toBeInTheDocument();
  });

  it("calls onToggle with the seat id when clicked", async () => {
    const { onToggle } = renderMap();
    await userEvent.click(screen.getByRole("option", { name: "Seat 1" }));
    expect(onToggle).toHaveBeenCalledWith("A-1-01");
  });

  it("marks selected seats with aria-selected", () => {
    renderMap({ selectedIds: new Set(["A-1-02"]) });
    expect(screen.getByRole("option", { name: "Seat 2" })).toHaveAttribute("aria-selected", "true");
  });

  it("moves the active seat with arrow keys", () => {
    const { onFocusChange } = renderMap();
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "ArrowRight" });
    expect(onFocusChange).toHaveBeenCalledWith("A-1-02"); // from default first seat
  });

  it("selects the active seat on Enter", () => {
    const { onToggle } = renderMap({ focusedId: "A-1-02" });
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Enter" });
    expect(onToggle).toHaveBeenCalledWith("A-1-02");
  });
});
