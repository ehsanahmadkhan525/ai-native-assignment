import { useCallback, useEffect, useMemo, useState } from "react";

import { useAnnouncer } from "./a11y/useAnnouncer";
import { ColorControls } from "./components/ColorControls";
import { SeatDetails } from "./components/SeatDetails";
import { SeatingMap } from "./components/SeatingMap";
import type { ColorMode } from "./components/seatColors";
import { SelectionSummary } from "./components/SelectionSummary";
import { countSeats, indexSeats, loadVenue, seatLabel } from "./data/loadVenue";
import { formatPrice, priceForTier } from "./data/pricing";
import { useSelection } from "./hooks/useSelection";
import type { SeatRef, Venue } from "./types";

export default function App() {
  const [venue, setVenue] = useState<Venue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [colorMode, setColorMode] = useState<ColorMode>("status");
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const { selectedIds, toggle, clear, max, count } = useSelection();
  const { message, announce } = useAnnouncer();

  useEffect(() => {
    loadVenue()
      .then(setVenue)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const seatIndex = useMemo<Map<string, SeatRef>>(
    () => (venue ? indexSeats(venue) : new Map()),
    [venue],
  );

  // Precompute one accessible label per seat (stable -> memoized seats hold).
  const labelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const ref of seatIndex.values()) {
      const price = formatPrice(priceForTier(ref.seat.priceTier));
      map.set(ref.seat.id, `${seatLabel(ref)}, ${price}, ${ref.seat.status}`);
    }
    return map;
  }, [seatIndex]);

  const handleToggleSeat = useCallback(
    (id: string) => {
      const ref = seatIndex.get(id);
      if (!ref) return;

      const alreadySelected = selectedIds.has(id);
      if (!alreadySelected && ref.seat.status !== "available") {
        announce(`${seatLabel(ref)} is ${ref.seat.status} and cannot be selected.`);
        return;
      }

      const result = toggle(id);
      const name = seatLabel(ref);
      if (result === "added") {
        announce(`Selected ${name}. ${count + 1} of ${max} seats selected.`);
      } else if (result === "removed") {
        announce(`Removed ${name}. ${count - 1} of ${max} seats selected.`);
      } else {
        announce(`You can select at most ${max} seats. Remove one to add another.`);
      }
    },
    [seatIndex, selectedIds, toggle, announce, count, max],
  );

  const handleFocusChange = useCallback((id: string) => setFocusedId(id), []);

  const handleClear = useCallback(() => {
    clear();
    announce("Selection cleared.");
  }, [clear, announce]);

  const toggleColorMode = useCallback(() => {
    setColorMode((m) => {
      const next = m === "status" ? "tier" : "status";
      announce(next === "tier" ? "Coloring seats by price tier." : "Coloring seats by status.");
      return next;
    });
  }, [announce]);

  const focusedRef = focusedId ? (seatIndex.get(focusedId) ?? null) : null;
  const selectedRefs = useMemo(
    () => [...selectedIds].map((id) => seatIndex.get(id)).filter((r): r is SeatRef => Boolean(r)),
    [selectedIds, seatIndex],
  );

  if (error) {
    return <div className="app-status">Failed to load venue: {error}</div>;
  }
  if (!venue) {
    return <div className="app-status">Loading seating map…</div>;
  }

  return (
    <div className="app">
      <header className="app__header">
        <h1>{venue.name}</h1>
        <p>
          {countSeats(venue).toLocaleString()} seats · {count} of {max} selected
        </p>
      </header>

      <main className="app__main">
        <SeatingMap
          venue={venue}
          selectedIds={selectedIds}
          colorMode={colorMode}
          labelById={labelById}
          onToggle={handleToggleSeat}
          focusedId={focusedId}
          onFocusChange={handleFocusChange}
        />

        <aside className="sidebar">
          <ColorControls colorMode={colorMode} onToggle={toggleColorMode} />
          <SeatDetails
            seatRef={focusedRef}
            selected={focusedRef ? selectedIds.has(focusedRef.seat.id) : false}
          />
          <SelectionSummary
            seats={selectedRefs}
            max={max}
            onRemove={handleToggleSeat}
            onClear={handleClear}
          />
        </aside>
      </main>

      {/* Visually-hidden live region for screen-reader announcements. */}
      <div className="sr-only" role="status" aria-live="polite">
        {message}
      </div>
    </div>
  );
}
