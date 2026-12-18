import { Maximize2, Minimize2 } from 'lucide-react';
import { useEffect, useState } from 'react';

export function ExpandStage() {
  const [full, setFull] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );
  const [supported, setSupported] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenEnabled),
  );
  useEffect(() => {
    const sync = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  if (!supported) return null;
  const label = full ? 'Вийти з повноекранного режиму' : 'На весь екран';
  return (
    <button
      className="arena-btn icon expand-stage"
      type="button"
      aria-label={label}
      title={label}
      onClick={(event) => {
        const parent =
          event.currentTarget.closest<HTMLElement>('.arena-host') ??
          event.currentTarget.closest<HTMLElement>('[data-arena]');
        const change = document.fullscreenElement
          ? document.exitFullscreen()
          : parent?.requestFullscreen();
        change?.catch(() => setSupported(false));
      }}
    >
      {full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
    </button>
  );
}
