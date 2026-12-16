import React, { useLayoutEffect, useRef } from 'react';

interface ModalProps {
  label: string;
  onClose: () => void;
  className?: string;
  /** A tap on the dimmed page behind the dialog closes it. */
  closeOnBackdrop?: boolean;
  children: React.ReactNode;
}

/**
 * Native modal dialog: the page behind is inert for pointer, Tab and screen readers, and focus
 * returns to the opener on close. It wears the area of the screen that opened it. Game hotkeys
 * stay quiet while it is open (`useGameHotkeys`).
 */
export const Modal: React.FC<ModalProps> = ({
  label,
  onClose,
  className = '',
  closeOnBackdrop = false,
  children,
}) => {
  const ref = useRef<HTMLDialogElement>(null);

  // A layout effect so `close()` runs while the dialog is still attached, which restores focus.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={`ui-dialog ${className}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // The dialog has no padding of its own, so a click that lands on it is a click on the backdrop.
      onClick={closeOnBackdrop ? (event) => event.target === ref.current && onClose() : undefined}
    >
      {children}
    </dialog>
  );
};
