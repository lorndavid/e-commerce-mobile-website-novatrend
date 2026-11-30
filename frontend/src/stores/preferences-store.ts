import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface PreferencesState {
  language: 'en' | 'km';
  currency: 'USD';
  exchangeRate: string;
  guestCartToken: string | null;
  setLanguage: (lang: 'en' | 'km') => void;
  setCurrency: (curr?: 'USD') => void;
  setExchangeRate: (rate: string) => void;
  setGuestCartToken: (token: string | null) => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      language: 'en',
      currency: 'USD',
      exchangeRate: '4100.0000',
      guestCartToken: null,
      setLanguage: (language) => {
        if (typeof document !== 'undefined') {
          document.documentElement.lang = language;
        }
        set({ language });
      },
      setCurrency: () => set({ currency: 'USD' }),
      setExchangeRate: (exchangeRate) => set({ exchangeRate }),
      setGuestCartToken: (guestCartToken) => set({ guestCartToken }),
    }),
    {
      name: 'novatrend-preferences',
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<PreferencesState> | undefined) ?? {};
        return {
          ...currentState,
          ...persisted,
          // Storefront pricing is strictly USD; override any legacy persisted currency.
          currency: 'USD',
        };
      },
    }
  )
);
