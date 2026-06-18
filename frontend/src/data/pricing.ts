// Maps a seat's price tier to a dollar amount, and formats money for display.

export const PRICE_BY_TIER: Record<number, number> = {
  1: 250, // premium / closest
  2: 150,
  3: 95,
  4: 55, // cheapest / farthest
};

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function priceForTier(tier: number): number {
  return PRICE_BY_TIER[tier] ?? 0;
}

export function formatPrice(amount: number): string {
  return currency.format(amount);
}
