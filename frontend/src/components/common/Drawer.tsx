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
      className="fixed inset-0 z-50 flex bg-black/45"
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <div
        className={`flex h-full w-full max-w-sm flex-col bg-white shadow-2xl ${
          side === 'left' ? 'order-first border-r' : 'border-l'
        } border-[#E8EAE5]`}
      >
        <div className="flex items-center justify-between border-b border-[#E8EAE5] px-5 py-4">
          <h2 className="text-base font-semibold tracking-tight text-[#171A17]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="inline-flex h-9 w-9 items-center justify-center text-[#686E68] transition-colors hover:text-[#171A17]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
