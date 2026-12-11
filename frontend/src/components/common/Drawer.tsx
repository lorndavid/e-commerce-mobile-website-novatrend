import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[100] flex bg-black/45 backdrop-blur-[1px] transition-opacity duration-200"
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <div
        className={`flex h-full w-full max-w-[360px] flex-col overflow-hidden bg-white shadow-2xl transition-transform duration-300 ${
          side === 'left' ? 'order-first border-r' : 'border-l'
        } border-[#E7EAE7]`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[#E7EAE7] px-5 py-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-[#111111]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#5F665F] transition-colors hover:bg-[#F1F6F3] hover:text-[#111111]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
      </div>
    </div>,
    document.body
  );
}
