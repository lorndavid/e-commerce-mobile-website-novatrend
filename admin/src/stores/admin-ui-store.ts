import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AdminUiState {
  sidebarCollapsed: boolean;
  language: 'en' | 'km';
  currency: 'USD' | 'KHR';
  exchangeRate: string;
  liveSyncEnabled: boolean;
  lastSyncedAt: string | null;
  toggleSidebar: () => void;
  setLanguage: (lang: 'en' | 'km') => void;
  setCurrency: (curr: 'USD' | 'KHR') => void;
  setExchangeRate: (rate: string) => void;
  toggleLiveSync: () => void;
  setLiveSyncEnabled: (enabled: boolean) => void;
  markSynced: () => void;
}

export const useAdminUiStore = create<AdminUiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      language: 'en',
      currency: 'USD',
      exchangeRate: '4100.0000',
      liveSyncEnabled: true,
      lastSyncedAt: null,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setLanguage: (language) => {
        if (typeof document !== 'undefined') {
          document.documentElement.lang = language;
        }
        set({ language });
      },
      setCurrency: (currency) => set({ currency }),
      setExchangeRate: (exchangeRate) => set({ exchangeRate }),
      toggleLiveSync: () => set((s) => ({ liveSyncEnabled: !s.liveSyncEnabled })),
      setLiveSyncEnabled: (liveSyncEnabled) => set({ liveSyncEnabled }),
      markSynced: () => set({ lastSyncedAt: new Date().toISOString() }),
    }),
    {
      name: 'novatrend-admin-ui',
    }
  )
);
