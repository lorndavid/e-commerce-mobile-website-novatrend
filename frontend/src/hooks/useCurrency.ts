import { usePreferencesStore } from '../stores/preferences-store';
import { formatDisplayPrice } from '../utils/currency';
import type { FormattedPricePair } from '../types/api';

export function useCurrency() {
  const exchangeRate = usePreferencesStore((s) => s.exchangeRate);
  const setCurrency = usePreferencesStore((s) => s.setCurrency);

  const formatPrice = (
    usdAmountOrPair: string | FormattedPricePair | undefined | null,
    overrideRate?: string
  ) => {
    return formatDisplayPrice(usdAmountOrPair, 'USD', overrideRate ?? exchangeRate);
  };

  return {
    currency: 'USD' as const,
    exchangeRate,
    setCurrency,
    formatPrice,
  };
}
