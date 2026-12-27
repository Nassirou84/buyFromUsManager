/**
 * Flot Boutique retail pricing, from the source cost P (scraped or typed, never changed here):
 *
 *   Retail = (P + LLC fee + Duties + Margin) × 1.18 VAT, rounded to the nearest dollar
 *
 * - LLC fee: 10% of P, at least $11 and at most $50
 * - Duties: 12.5% of P
 * - Margin: 15% of P, at least $10 and at most $100
 *
 * Applies to new prices only: products already in the catalogue keep theirs until an admin reprices them.
 */
export const LLC_FEE_RATE = 0.1;
export const LLC_FEE_MIN = 11;
export const LLC_FEE_MAX = 50;
export const DUTIES_RATE = 0.125;
export const MARGIN_RATE = 0.15;
export const MARGIN_MIN = 10;
export const MARGIN_MAX = 100;
export const VAT_RATE = 0.18;

export interface RetailPriceBreakdown {
  sourceCost: number;
  llcFee: number;
  duties: number;
  margin: number;
  /** Source cost + LLC fee + duties + margin, before VAT. */
  subtotal: number;
  vat: number;
  /** Subtotal with VAT, to the cent. */
  exactRetail: number;
  /** exactRetail rounded to the nearest dollar: the price to use. */
  retail: number;
}

// Half-up to the cent. toPrecision drops float noise first: 1942.575 is stored as 1942.57499…,
// which would otherwise round down.
const cents = (value: number): number => Math.round(Number((value * 100).toPrecision(12))) / 100;

/** The retail price and its parts for a source cost. Null for a missing, zero or negative cost. */
export const calculateRetailPrice = (sourceCost: number): RetailPriceBreakdown | null => {
  if (!Number.isFinite(sourceCost) || sourceCost <= 0) return null;

  const llcFee = Math.min(LLC_FEE_MAX, Math.max(LLC_FEE_MIN, sourceCost * LLC_FEE_RATE));
  const duties = sourceCost * DUTIES_RATE;
  const margin = Math.min(MARGIN_MAX, Math.max(MARGIN_MIN, sourceCost * MARGIN_RATE));
  const subtotal = sourceCost + llcFee + duties + margin;
  // Rounded to the cent first, the way the method's examples show it, then to the dollar.
  const exactRetail = cents(subtotal * (1 + VAT_RATE));

  return {
    sourceCost,
    llcFee: cents(llcFee),
    duties: cents(duties),
    margin: cents(margin),
    subtotal: cents(subtotal),
    vat: cents(exactRetail - subtotal),
    exactRetail,
    retail: Math.round(exactRetail),
  };
};
