import { useId, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useModalDialog } from './useModalDialog';

interface UtilityDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  compact?: boolean;
}

export function UtilityDialog({ open, onClose, title, children, compact }: UtilityDialogProps) {
  const { dialog, dismiss } = useModalDialog(open, onClose);
  const heading = useId();

  if (!open) return null;
  return (
    <dialog
      ref={dialog} className={`utility-dialog ${compact ? 'utility-compact' : ''}`}
      aria-labelledby={heading}
      onCancel={(event) => { event.preventDefault(); dismiss(); }}
      onClick={(event) => { if (event.target === event.currentTarget) dismiss(); }}
    >
      <div className="utility-frame">
        <header className="utility-header">
          <h2 id={heading}>{title}</h2>
          <button type="button" className="icon-button" autoFocus aria-label={`Close ${title.toLowerCase()}`} onClick={() => dismiss()}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
