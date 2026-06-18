import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { MAX_SEATS, useSelection } from "./useSelection";

describe("useSelection", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it("adds and removes seats", () => {
    const { result } = renderHook(() => useSelection());

    act(() => void result.current.toggle("A-1"));
    expect(result.current.selectedIds.has("A-1")).toBe(true);
    expect(result.current.count).toBe(1);

    act(() => void result.current.toggle("A-1"));
    expect(result.current.selectedIds.has("A-1")).toBe(false);
    expect(result.current.count).toBe(0);
  });

  it("enforces the 8-seat cap", () => {
    const { result } = renderHook(() => useSelection());

    act(() => {
      for (let i = 0; i < MAX_SEATS; i++) result.current.toggle(`S${i}`);
    });
    expect(result.current.count).toBe(MAX_SEATS);
    expect(result.current.isFull).toBe(true);

    let outcome: string | undefined;
    act(() => {
      outcome = result.current.toggle("ONE-MORE");
    });
    expect(outcome).toBe("full");
    expect(result.current.count).toBe(MAX_SEATS); // unchanged
  });

  it("persists to localStorage and restores on reload", () => {
    const first = renderHook(() => useSelection());
    act(() => void first.result.current.toggle("A-9"));

    // A fresh hook instance reads the persisted value (simulates a reload).
    const second = renderHook(() => useSelection());
    expect(second.result.current.selectedIds.has("A-9")).toBe(true);
  });
});
