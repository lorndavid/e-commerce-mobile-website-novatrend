import { Modal } from './Modal';

interface ConfirmationDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmationDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  return (
    <Modal isOpen={isOpen} onClose={onCancel} title={title}>
      <p className="text-sm text-[#5F665F]">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="border border-[#E7EAE7] px-4 py-2 text-xs font-medium uppercase tracking-wider text-[#111111] transition-colors hover:bg-[#F4F7F5]"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="bg-[#164A36] px-4 py-2 text-xs font-medium uppercase tracking-wider text-white transition-colors hover:bg-[#103D2D]"
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
