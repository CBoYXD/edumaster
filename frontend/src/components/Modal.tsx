import React, { useLayoutEffect, useRef } from 'react';

interface ModalProps {
  label: string;
  onClose: () => void;
  className?: string;
  children: React.ReactNode;
}

/**
 * Native modal dialog: the page behind is inert for pointer, Tab and screen readers, and focus
 * returns to the opener on close. It wears the area of the screen that opened it.
 */
export const Modal: React.FC<ModalProps> = ({ label, onClose, className = '', children }) => {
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
      // Session hotkeys listen on `window`; keys typed in the dialog must not reach them.
      onKeyDown={(event) => event.stopPropagation()}
    >
      {children}
    </dialog>
  );
};
