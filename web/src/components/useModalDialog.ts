import { useEffect, useRef } from 'react';

export function useModalDialog(open: boolean, onClose: () => void) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    const trigger = document.activeElement;
    element.showModal();
    document.body.classList.add('reading-open');
    return () => {
      element.close();
      delete element.dataset.closing;
      document.body.classList.remove('reading-open');
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);

  const dismiss = (afterClose = onClose) => {
    const element = dialog.current;
    if (!element?.open || element.dataset.closing) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !element.getAnimations) {
      afterClose();
      return;
    }

    element.dataset.closing = 'true';
    const exit = element.getAnimations().find(
      (animation) => 'animationName' in animation && animation.animationName === 'dialog-exit'
    );
    if (!exit) {
      afterClose();
      return;
    }

    const finish = () => {
      if (element.isConnected && element.open) afterClose();
    };
    void exit.finished.then(finish, finish);
  };

  return { dialog, dismiss };
}
