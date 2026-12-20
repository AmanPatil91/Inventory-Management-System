/**
 * Integer-cents arithmetic helpers to eliminate floating-point drift
 * in all financial calculations across Purchases, Sales, and Reports.
 */
export function toCents(amount) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100);
}

export function fromCents(cents) {
  return Math.round(cents) / 100;
}

export function calcLineTotals({ quantity, rate, discount = 0, taxPercentage = 0 }) {
  const rateCents = toCents(rate);
  const grossCents = Math.round(rateCents * Number(quantity));
  const discountCents = Math.min(toCents(discount), grossCents);
  const taxableCents = grossCents - discountCents;
  const taxCents = Math.round((taxableCents * Number(taxPercentage || 0)) / 100);
  const totalCents = taxableCents + taxCents;

  return {
    lineSubtotalCents: taxableCents,
    discountCents,
    taxCents,
    lineTotalCents: totalCents,
    lineSubtotal: fromCents(taxableCents),
    discount: fromCents(discountCents),
    taxAmount: fromCents(taxCents),
    lineTotal: fromCents(totalCents),
  };
}

export function calcDocumentTotals(calculatedLines) {
  const subtotalCents = calculatedLines.reduce((sum, l) => sum + l.lineSubtotalCents, 0);
  const totalDiscountCents = calculatedLines.reduce((sum, l) => sum + l.discountCents, 0);
  const totalTaxCents = calculatedLines.reduce((sum, l) => sum + l.taxCents, 0);
  const grandTotalCents = subtotalCents + totalTaxCents;

  return {
    subtotal: fromCents(subtotalCents),
    totalDiscount: fromCents(totalDiscountCents),
    totalTax: fromCents(totalTaxCents),
    grandTotal: fromCents(grandTotalCents),
    grandTotalCents,
  };
}

export function computePaymentStatus(paidCents, grandTotalCents) {
  if (paidCents <= 0) return 'unpaid';
  if (paidCents >= grandTotalCents) return 'paid';
  return 'partial';
}
