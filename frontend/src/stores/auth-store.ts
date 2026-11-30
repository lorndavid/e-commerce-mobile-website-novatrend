import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserProfile } from '../types/api';

interface AuthState {
  user: UserProfile | null;
  accessToken: string | null;
  setSession: (user: UserProfile, accessToken: string) => void;
  updateUser: (user: UserProfile) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      setSession: (user, accessToken) => set({ user, accessToken }),
      updateUser: (user) => set({ user }),
      clearSession: () => set({ user: null, accessToken: null }),
    }),
    {
      name: 'novatrend-auth',
    }
  )
);
