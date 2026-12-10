import React from 'react';
import { MathFormula } from './MathFormula';

/** Refits when the available width or the loaded fonts change. */
function observeFit(box: HTMLElement, fit: () => void) {
  let active = true;
  let width = -1;
  let frame = 0;
  const resize = new ResizeObserver(([entry]) => {
    if (entry.contentRect.width === width) return;
    width = entry.contentRect.width;
    // Refitting changes the observed height, which must not happen inside the observer callback.
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(fit);
  });
  fit();
  resize.observe(box);
  document.fonts.addEventListener('loadingdone', fit);
  void document.fonts.ready.then(() => { if (active) fit(); });

  return () => {
    active = false;
    resize.disconnect();
    cancelAnimationFrame(frame);
    document.fonts.removeEventListener('loadingdone', fit);
  };
}

/** Scales the formula inside `box` down until nothing of it is wider than the box. */
function fitToWidth(box: HTMLSpanElement | null) {
  if (!box) return;
  const segments = Array.from(box.querySelectorAll<HTMLElement>('[data-formula-segment]'));
  if (!segments.length) return;

  const fit = () => {
    for (const segment of segments) {
      segment.style.fontSize = '';
      // KaTeX spacing does not scale exactly with the font, so measure again after shrinking.
      let scale = 1;
      for (let pass = 0; pass < 4 && segment.scrollWidth > segment.clientWidth; pass++) {
        scale *= (segment.clientWidth - 1) / segment.scrollWidth;
        segment.style.fontSize = `${scale}em`;
      }
    }
  };

  return observeFit(box, fit);
}

/** Long unbreakable condition fragments must fit without hiding their ends. */
export function fitInlineSegments(box: HTMLDivElement | null) {
  if (!box) return;
  const segments = Array.from(box.querySelectorAll<HTMLElement>('[data-formula-segment]'));
  const fit = () => {
    for (const segment of segments) {
      segment.style.fontSize = '';
      let scale = 1;
      for (let pass = 0; pass < 4 && segment.scrollWidth > segment.clientWidth; pass++) {
        scale *= (segment.clientWidth - 1) / segment.scrollWidth;
        segment.style.fontSize = `${scale}em`;
      }
    }
  };
  return observeFit(box, fit);
}

/**
 * A formula that is never cut at the edge of its box. It wraps where KaTeX allows a break; a part
 * that cannot break (a long root or fraction) is scaled down to the width there is.
 */
export const FitFormula: React.FC<{ latex: string; displayMode?: boolean; visualLatex?: string }> = ({
  latex,
  displayMode,
  visualLatex,
}) => (
  // Keyed by the formula, so that a new one is measured afresh.
  <span key={`${latex}:${visualLatex ?? ''}`} ref={fitToWidth} className="block w-full">
    {/* The side padding holds the 2px KaTeX hangs past a trailing subscript. */}
    <MathFormula latex={latex} visualLatex={visualLatex} displayMode={displayMode} className="px-[3px]" />
  </span>
);
