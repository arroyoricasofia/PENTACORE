import type { Variation } from '@pentacore/models';

/**
 * Returns the display price for a variation.
 *
 * Priority order:
 *  1. First warehouse price in the `prices` array (backend returns default warehouse first)
 *  2. The variation's SRP (`srp` field)
 *  3. Zero as a safe fallback
 *
 * The store app does not know the user's fulfillment warehouse at browse time,
 * so we always show the default warehouse price as the listed price.
 * The actual locked price is resolved server-side at checkout.
 */
export function getDefaultPrice(variation: Variation | null | undefined): number {
  if (!variation) return 0;
  const warehousePrice = variation.prices?.[0]?.price;
  if (warehousePrice != null) return warehousePrice;
  return variation.srp ?? 0;
}
