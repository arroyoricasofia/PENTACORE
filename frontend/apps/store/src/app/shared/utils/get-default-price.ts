import type { CustomerProductDiscount, Variation } from '@pentacore/models';

type VariationWithDiscounts = Variation & {
  customerProductDiscounts?: CustomerProductDiscount[] | CustomerProductDiscount | null;
  price?: number;
};

/**
 * Returns the display price for a variation.
 *
 * Priority order:
 *  1. Active customer product discount (APPROVED or PENDING_ADJUSTMENT)
 *  2. Default warehouse price / first warehouse price in the `prices` array
 *  3. The variation's SRP (`srp` field) or base price
 *  4. Zero as a safe fallback
 */
export function getDefaultPrice(variation: Variation | null | undefined): number {
  if (!variation) return 0;

  const v = variation as VariationWithDiscounts;
  const rawDiscounts = v.customerProductDiscounts;
  const activeDiscount = Array.isArray(rawDiscounts)
    ? rawDiscounts.find(
        (d: CustomerProductDiscount) =>
          d.status === 'APPROVED' || d.status === 'PENDING_ADJUSTMENT'
      )
    : rawDiscounts;

  if (
    activeDiscount &&
    (activeDiscount.status === 'APPROVED' ||
      activeDiscount.status === 'PENDING_ADJUSTMENT') &&
    activeDiscount.price != null
  ) {
    return Number(activeDiscount.price);
  }

  // 2. Default warehouse price / first warehouse price
  const warehousePrice =
    variation.prices?.find(p => p.warehouse?.isDefault)?.price ??
    variation.prices?.[0]?.price;
  if (warehousePrice != null) return Number(warehousePrice);

  // 3. Variation SRP / base price fallback
  return Number(variation.srp ?? v.price ?? 0);
}

/**
 * Returns true when a variation has an active customer product discount.
 */
export function hasCustomerDiscount(variation: Variation | null | undefined): boolean {
  if (!variation) return false;
  const v = variation as VariationWithDiscounts;
  const rawDiscounts = v.customerProductDiscounts;
  const activeDiscount = Array.isArray(rawDiscounts)
    ? rawDiscounts.find(
        (d: CustomerProductDiscount) =>
          d.status === 'APPROVED' || d.status === 'PENDING_ADJUSTMENT'
      )
    : rawDiscounts;
  return Boolean(
    activeDiscount &&
      (activeDiscount.status === 'APPROVED' || activeDiscount.status === 'PENDING_ADJUSTMENT') &&
      activeDiscount.price != null
  );
}

/**
 * Returns the standard retail price (default warehouse price or SRP) before any customer
 * discount, or null if there is no standard price to display alongside the discounted one.
 */
export function getOriginalRetailPrice(variation: Variation | null | undefined): number | null {
  if (!variation) return null;
  const warehousePrice =
    variation.prices?.find(p => p.warehouse?.isDefault)?.price ??
    variation.prices?.[0]?.price;
  const original = warehousePrice ?? variation.srp ?? null;
  return original != null ? Number(original) : null;
}

