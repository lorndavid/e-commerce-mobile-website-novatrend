import { useAdminUiStore } from '../stores/admin-ui-store';
import { formatAdminMoney } from '../utils/currency';
import type { FormattedPricePair } from '../types/admin';

export function useAdminCurrency() {
  const currency = useAdminUiStore((s) => s.currency);
  const exchangeRate = useAdminUiStore((s) => s.exchangeRate);
  const setCurrency = useAdminUiStore((s) => s.setCurrency);

  const formatMoney = (
    usdOrPair: string | number | FormattedPricePair | undefined | null,
    overrideRate?: string
  ) => formatAdminMoney(usdOrPair, currency, overrideRate ?? exchangeRate);

  return {
    currency,
    exchangeRate,
    setCurrency,
    formatMoney,
  };
}
