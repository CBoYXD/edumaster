import { useEffect } from 'react';

/**
 * An open dialog owns the keyboard. Asking the page rather than the event target also covers
 * focus that fell to `<body>` because the focused control was removed or disabled.
 */
export function ignoreWhileDialogOpen(
  handler: (event: KeyboardEvent) => void,
  page: { querySelector(selector: string): unknown },
): (event: KeyboardEvent) => void {
  return (event) => {
    if (!page.querySelector('dialog[open]')) handler(event);
  };
}

/** Window-level hotkeys of the session and its mini-games. */
export function useGameHotkeys(onKeyDown: (event: KeyboardEvent) => void): void {
  useEffect(() => {
    const listener = ignoreWhileDialogOpen(onKeyDown, document);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [onKeyDown]);
}
