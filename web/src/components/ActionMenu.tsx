import { useEffect, useRef, useState, type ReactNode } from 'react';

interface ActionMenuProps {
  label: string;
  trigger: ReactNode;
  children: ReactNode;
  className?: string;
}

export function ActionMenu({ label, trigger, children, className = '' }: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const dismissOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  return (
    <div
      className={`action-menu ${className}`}
      ref={root}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          button.current?.focus();
        }
      }}
    >
      <button
        className="icon-button"
        ref={button}
        type="button"
        aria-label={label}
        aria-expanded={open}
        title={label}
        onClick={() => setOpen(!open)}
      >
        {trigger}
      </button>
      {open && (
        <div className="action-panel" role="group" aria-label={label} onClick={(event) => {
          if (!(event.target as Element).closest('button, a')) return;
          setOpen(false);
          button.current?.focus();
        }}>
          {children}
        </div>
      )}
    </div>
  );
}
