import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { StaffUser } from '../types/admin';

interface AdminAuthState {
  user: StaffUser | null;
  accessToken: string | null;
  setSession: (user: StaffUser, accessToken: string) => void;
  updateUser: (user: StaffUser) => void;
  clearSession: () => void;
}

export const useAdminAuthStore = create<AdminAuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      setSession: (user, accessToken) => set({ user, accessToken }),
      updateUser: (user) => set({ user }),
      clearSession: () => set({ user: null, accessToken: null }),
    }),
    {
      name: 'novatrend-admin-auth',
    }
  )
);
