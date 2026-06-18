import { useCallback, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "seating.selection.v1";
export const MAX_SEATS = 8;

export type ToggleResult = "added" | "removed" | "full";

/** Read the persisted selection from localStorage (defensively). */
function loadInitial(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((x): x is string => typeof x === "string").slice(0, MAX_SEATS));
    }
  } catch {
    // ignore malformed/unavailable storage
  }
  return new Set();
}

/**
 * Owns the set of selected seat ids. Enforces the 8-seat cap and persists the
 * selection to localStorage so it survives a page reload.
 *
 * `toggle` returns what happened ("added" | "removed" | "full") so the caller
 * can announce it to screen readers.
 */
export function useSelection() {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(loadInitial);

  // Mirror state in a ref so `toggle` can compute its result synchronously even
  // across rapid successive calls (before React re-renders). The handlers below
  // update it immediately; this effect keeps it in sync for any other change.
  const ref = useRef(selectedIds);

  // Persist on every change and keep the ref in sync.
  useEffect(() => {
    ref.current = selectedIds;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...selectedIds]));
    } catch {
      // ignore storage failures (e.g. private mode quota)
    }
  }, [selectedIds]);

  const toggle = useCallback((id: string): ToggleResult => {
    const current = ref.current;

    if (current.has(id)) {
      const next = new Set(current);
      next.delete(id);
      ref.current = next;
      setSelectedIds(next);
      return "removed";
    }

    if (current.size >= MAX_SEATS) {
      return "full"; // no change
    }

    const next = new Set(current);
    next.add(id);
    ref.current = next;
    setSelectedIds(next);
    return "added";
  }, []);

  const clear = useCallback(() => {
    ref.current = new Set();
    setSelectedIds(new Set());
  }, []);

  return {
    selectedIds,
    toggle,
    clear,
    max: MAX_SEATS,
    count: selectedIds.size,
    isFull: selectedIds.size >= MAX_SEATS,
  };
}
