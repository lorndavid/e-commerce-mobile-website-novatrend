import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useOverlayMotion } from '../../hooks/useAdminMotion';
import { Button } from './Button';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-2xl',
  footer,
  children,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useOverlayMotion(panelRef, isOpen, 'modal');

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/45 p-3 sm:p-4"
    >
      <div
        ref={panelRef}
        className={`flex max-h-[90vh] w-full ${maxWidthClass} flex-col border border-[#E5E9E5] bg-white shadow-xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E9E5] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#111111]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#606760]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-[#606760] transition-colors hover:bg-[#F4F7F5] hover:text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E5E9E5] bg-[#F7F8F7] px-6 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  children: ReactNode;
}

export function Drawer({
  isOpen,
  onClose,
  title,
  subtitle,
  widthClass = 'max-w-xl',
  children,
}: DrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useOverlayMotion(panelRef, isOpen, 'drawer');

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex bg-[#111111]/40"
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className={`flex h-full w-full ${widthClass} flex-col border-l border-[#E5E9E5] bg-white shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E9E5] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#111111]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#606760]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-[#606760] transition-colors hover:bg-[#F4F7F5] hover:text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  isPending?: boolean;
  children?: ReactNode;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  isPending = false,
  children,
}: ConfirmDialogProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle={description}
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isPending}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending ? 'Processing...' : confirmLabel}
          </Button>
        </>
      }
    >
      {children ?? (
        <p className="text-xs leading-relaxed text-[#606760]">
          Please confirm you want to proceed with this operation.
        </p>
      )}
    </Modal>
  );
}
