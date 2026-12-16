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
        className={`flex h-full w-[88vw] max-w-[360px] flex-col overflow-hidden bg-white shadow-2xl transition-transform duration-300 ${
          side === 'left' ? 'order-first border-r' : 'border-l'
        } border-[#E7EBE7]`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[#E7EBE7] px-5 py-3.5">
          <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-[#171B18]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#626B64] transition-colors hover:bg-[#F1F6F3] hover:text-[#171B18]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
