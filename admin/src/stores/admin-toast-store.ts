import { create } from 'zustand';

export interface AdminToast {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface AdminToastState {
  toasts: AdminToast[];
  pushToast: (toast: Omit<AdminToast, 'id'>) => void;
  dismissToast: (id: string) => void;
}

export const useAdminToastStore = create<AdminToastState>((set) => ({
  toasts: [],
  pushToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },
  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
