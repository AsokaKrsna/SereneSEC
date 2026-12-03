import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface UtilityDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  compact?: boolean;
}

export function UtilityDialog({ open, onClose, title, children, compact }: UtilityDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();

  useEffect(() => {
    if (!open || !dialog.current) return;
    const element = dialog.current;
    const trigger = document.activeElement;
    element.showModal();
    document.body.classList.add('reading-open');
    return () => {
      element.close();
      document.body.classList.remove('reading-open');
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  return (
    <dialog
      ref={dialog} className={`utility-dialog ${compact ? 'utility-compact' : ''}`}
      aria-labelledby={heading}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="utility-frame">
        <header className="utility-header">
          <h2 id={heading}>{title}</h2>
          <button type="button" className="icon-button" autoFocus aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
