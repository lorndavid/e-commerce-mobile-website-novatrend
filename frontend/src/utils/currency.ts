import type { FormattedPricePair } from '../types/api';

/**
 * Formats a USD string amount or backend FormattedPricePair into USD or KHR
 * using integer cents / scaled integer arithmetic (no floating-point inaccuracies).
 */
export function formatDisplayPrice(
  usdAmountOrPair: string | FormattedPricePair | undefined | null,
  currency: 'USD' | 'KHR',
  exchangeRateStr = '4100.0000'
): string {
  if (!usdAmountOrPair) {
    return currency === 'KHR' ? '0 ៛' : '$0.00';
  }

  if (typeof usdAmountOrPair === 'object' && 'formatted_usd' in usdAmountOrPair) {
    return currency === 'KHR' ? usdAmountOrPair.formatted_khr : usdAmountOrPair.formatted_usd;
  }

  const cleanUsd = String(usdAmountOrPair).trim();
  const [wholePart = '0', decPart = '00'] = cleanUsd.split('.');
  const paddedDec = (decPart + '00').slice(0, 2);
  const cents = BigInt(wholePart) * 100n + BigInt(paddedDec);

  if (currency === 'USD') {
    const sign = cents < 0n ? '-' : '';
    const absCents = cents < 0n ? -cents : cents;
    const dollars = absCents / 100n;
    const remainderCents = (absCents % 100n).toString().padStart(2, '0');
    return `${sign}$${dollars.toString()}.${remainderCents}`;
  }

  const [rateWhole = '4100', rateDec = '0000'] = String(exchangeRateStr).trim().split('.');
  const paddedRateDec = (rateDec + '0000').slice(0, 4);
  const scaledRate = BigInt(rateWhole) * 10000n + BigInt(paddedRateDec);

  // cents (10^2) * scaledRate (10^4) = 10^6 scale
  const divisor = 1000000n;
  const rawKhr = (cents * scaledRate + divisor / 2n) / divisor;
  return `${Number(rawKhr).toLocaleString('en-US')} ៛`;
}
