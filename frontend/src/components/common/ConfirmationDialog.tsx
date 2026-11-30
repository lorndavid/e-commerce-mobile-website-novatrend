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
      <p className="text-sm text-[#686E68]">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="border border-[#E8EAE5] px-4 py-2 text-sm font-medium text-[#171A17] transition-colors hover:bg-[#F8F8F4]"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="bg-[#164A36] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#103D2D]"
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
