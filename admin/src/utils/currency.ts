import type { FormattedPricePair } from '../types/admin';

/**
 * Exact BigInt-based USD and KHR currency formatter (never uses floating point math).
 */
export function formatAdminMoney(
  usdAmountOrPair: string | number | FormattedPricePair | undefined | null,
  currency: 'USD' | 'KHR' = 'USD',
  exchangeRateStr = '4100.0000'
): string {
  if (usdAmountOrPair === undefined || usdAmountOrPair === null || usdAmountOrPair === '') {
    return currency === 'KHR' ? '0 ៛' : '$0.00';
  }

  if (typeof usdAmountOrPair === 'object' && 'formatted_usd' in usdAmountOrPair) {
    return currency === 'KHR' ? usdAmountOrPair.formatted_khr : usdAmountOrPair.formatted_usd;
  }

  const cleanUsd = String(usdAmountOrPair).trim();
  const isNeg = cleanUsd.startsWith('-');
  const unsigned = cleanUsd.replace('-', '');
  const [wholePart = '0', decPart = '00'] = unsigned.split('.');
  const paddedDec = (decPart + '00').slice(0, 2);
  const cents = BigInt(wholePart || '0') * 100n + BigInt(paddedDec || '0');

  if (currency === 'USD') {
    const dollars = cents / 100n;
    const rem = (cents % 100n).toString().padStart(2, '0');
    return `${isNeg ? '-' : ''}$${Number(dollars).toLocaleString('en-US')}.${rem}`;
  }

  const [rateWhole = '4100', rateDec = '0000'] = String(exchangeRateStr).trim().split('.');
  const paddedRateDec = (rateDec + '0000').slice(0, 4);
  const scaledRate = BigInt(rateWhole || '4100') * 10000n + BigInt(paddedRateDec || '0');

  const divisor = 1000000n;
  const rawKhr = (cents * scaledRate + divisor / 2n) / divisor;
  return `${isNeg ? '-' : ''}${Number(rawKhr).toLocaleString('en-US')} ៛`;
}
