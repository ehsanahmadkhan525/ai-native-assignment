import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "./App";
import type { Venue } from "./types";

const venue: Venue = {
  venueId: "t",
  name: "Test Arena",
  map: { width: 200, height: 200 },
  sections: [
    {
      id: "A",
      label: "Lower A",
      transform: { x: 0, y: 0, scale: 1 },
      rows: [
        {
          index: 1,
          seats: [
            { id: "A-1-01", col: 1, x: 10, y: 10, priceTier: 1, status: "available" }, // $250
            { id: "A-1-02", col: 2, x: 30, y: 10, priceTier: 2, status: "available" }, // $150
            { id: "A-1-03", col: 3, x: 50, y: 10, priceTier: 1, status: "sold" },
          ],
        },
      ],
    },
  ],
};

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => venue }) as Response),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("App (integration)", () => {
  it("loads the venue and renders its seats", async () => {
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Test Arena" })).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(3);
  });

  it("selects seats and updates the summary + subtotal", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("listbox");

    await user.click(screen.getByRole("option", { name: /Seat 1,/ }));
    await user.click(screen.getByRole("option", { name: /Seat 2,/ }));

    const summary = screen.getByRole("region", { name: "Your selection" });
    expect(within(summary).getByText(/Lower A · Row 1 · Seat 1/)).toBeInTheDocument();
    expect(within(summary).getByText("$400.00")).toBeInTheDocument(); // 250 + 150
    expect(screen.getByText(/2 of 8 selected/)).toBeInTheDocument();
  });

  it("does not select a sold seat", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("listbox");

    await user.click(screen.getByRole("option", { name: /Seat 3,/ }));
    expect(screen.getByText(/0 of 8 selected/)).toBeInTheDocument();
  });

  it("toggles the heat-map legend button", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("listbox");

    const toggle = screen.getByRole("button", { name: "Heat-map by price" });
    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Color by status" })).toBeInTheDocument();
  });
});
