import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  side?: 'left' | 'right';
  children: ReactNode;
}

export function Drawer({ isOpen, onClose, title, side = 'right', children }: DrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex bg-black/40 transition-opacity duration-200"
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <div
        className={`flex h-full w-full max-w-sm flex-col bg-white transition-transform duration-300 ${
          side === 'left' ? 'order-first border-r' : 'border-l'
        } border-[#E7EAE7]`}
      >
        <div className="flex items-center justify-between border-b border-[#E7EAE7] px-5 py-4">
          <h2 className="text-sm font-semibold tracking-[0.12em] uppercase text-[#111111]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="inline-flex h-9 w-9 items-center justify-center text-[#5F665F] transition-colors hover:text-[#111111]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
