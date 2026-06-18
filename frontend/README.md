# Interactive Event Seating Map

A React + TypeScript app that renders an interactive seating map. Click or keyboard-select
up to 8 seats, see live details and a running subtotal, and it all survives a page reload.
Built to stay smooth at ~15,000 seats.

## Run it

```bash
pnpm install
pnpm dev          # http://localhost:5173
```

Or with [`just`](https://github.com/casey/just):

```bash
just install      # pnpm install
just web          # pnpm dev
just tests        # pnpm test
just build        # pnpm build  (type-check + production bundle)
just lint         # pnpm lint
```

The seating data lives in [`public/venue.json`](public/venue.json) (~15,000 seats).
Regenerate it with `pnpm generate-venue` (see [`scripts/generate-venue.ts`](scripts/generate-venue.ts)).

## Features

- **Renders every seat** from `venue.json` at its absolute position, grouped by section.
- **Smooth at 15k seats** — pan and zoom never re-render the seats (see Performance below).
- **Mouse + keyboard selection** — click a seat, or use arrow keys to move and Enter/Space to select.
- **Seat details** (section, row, seat, price, status) shown on focus/click.
- **Up to 8 seats**, with a live summary and subtotal; selection **persists across reload** (`localStorage`).
- **Accessibility** — `aria-label` per seat, a focus outline, keyboard navigation, and an
  `aria-live` region that announces selections.
- **Responsive** — sidebar sits beside the map on desktop and stacks below it on mobile.
- **Heat-map toggle** — recolor seats by price tier instead of status, with a matching legend.

## Performance: how it stays smooth at 15k seats

The assignment's two hard parts — 60fps with 15k seats **and** full keyboard accessibility —
pull in opposite directions. The approach:

- **Render once, never on interaction.** All seats render into a memoized
  [`SeatLayer`](src/components/SeatLayer.tsx). Its props don't change when you pan, zoom, or
  move the keyboard cursor, so React skips re-rendering the 15k seats entirely.
- **Pan = native scroll.** The SVG sits in a scrollable container; scrolling is the browser's
  job, costing zero React work.
- **Zoom = resize the SVG**, keeping a constant `viewBox`. The browser rescales the rendered
  image; the seat elements are untouched.
- **The keyboard cursor is a separate overlay** ([`SeatingMap`](src/components/SeatingMap.tsx)),
  so moving it with arrow keys re-renders one small `<circle>`, not the grid.
- Selecting a seat re-renders only that seat, thanks to `React.memo` on
  [`Seat`](src/components/Seat.tsx).


## Accessibility approach

A naïve "every seat is tabbable" design would create 15,000 tab stops. Instead the grid uses
the **`aria-activedescendant` pattern**: the SVG is one focusable `listbox`, and an "active
seat" moves with the arrow keys (`aria-activedescendant` points screen readers at it). Enter or
Space toggles selection, and a visually-hidden `aria-live` region announces what happened
(e.g. "Selected Section S14 · Row 2 · Seat 9. 3 of 8 seats selected.").

## Tests

```bash
pnpm test
```

- [`src/data/venue.test.ts`](src/data/venue.test.ts) — seat counting, id indexing, pricing.
- [`src/hooks/useSelection.test.ts`](src/hooks/useSelection.test.ts) — add/remove, the 8-seat
  cap, and `localStorage` persistence across "reloads".
- [`src/components/SeatingMap.test.tsx`](src/components/SeatingMap.test.tsx) — seats render as
  options, click + keyboard selection, `aria-selected`.
- [`src/App.test.tsx`](src/App.test.tsx) — end-to-end: load venue, select seats, summary +
  subtotal update, sold seats rejected, heat-map toggle.

## Tech & structure

Vite + React 19 + TypeScript (`strict: true`). No UI library — plain CSS. ESLint + Prettier.

```
src/
├── App.tsx                    # composition: loads venue, wires selection + sidebar
├── main.tsx, styles.css
├── types.ts                   # Venue/Section/Row/Seat types
├── data/
│   ├── loadVenue.ts           # fetch + flatten venue.json into a seat index
│   └── pricing.ts             # price tier -> amount, currency formatting
├── hooks/
│   └── useSelection.ts        # selection set: 8-seat cap + localStorage
├── a11y/
│   └── useAnnouncer.ts        # aria-live announcements
└── components/
    ├── SeatingMap.tsx         # viewport, zoom, keyboard nav, cursor overlay
    ├── SeatLayer.tsx          # memoized: renders all 15k seats once
    ├── Seat.tsx               # one memoized seat
    ├── seatColors.ts          # status/tier colors shared with the legend
    ├── SeatDetails.tsx        # focused-seat details panel
    ├── SelectionSummary.tsx   # selected list + subtotal
    └── ColorControls.tsx      # heat-map toggle + legend
```
