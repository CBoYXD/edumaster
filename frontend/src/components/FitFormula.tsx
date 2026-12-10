import React from 'react';
import { MathFormula } from './MathFormula';

/** Scales the formula inside `box` down until nothing of it is wider than the box. */
function fitToWidth(box: HTMLSpanElement | null) {
  const formula = box?.firstElementChild;
  if (!box || !formula) return;

  const fit = () => {
    box.style.fontSize = '';
    // KaTeX spacing does not scale exactly with the font, so measure again after shrinking.
    let scale = 1;
    for (let pass = 0; pass < 4 && formula.scrollWidth > formula.clientWidth; pass++) {
      scale *= (formula.clientWidth - 1) / formula.scrollWidth;
      box.style.fontSize = `${scale}em`;
    }
  };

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
  // The KaTeX fonts arrive after the first layout and change the width of the formula.
  document.fonts.addEventListener('loadingdone', fit);
  void document.fonts.ready.then(fit);

  return () => {
    resize.disconnect();
    cancelAnimationFrame(frame);
    document.fonts.removeEventListener('loadingdone', fit);
  };
}

/**
 * A formula that is never cut at the edge of its box. It wraps where KaTeX allows a break; a part
 * that cannot break (a long root or fraction) is scaled down to the width there is.
 */
export const FitFormula: React.FC<{ latex: string; displayMode?: boolean }> = ({
  latex,
  displayMode,
}) => (
  // Keyed by the formula, so that a new one is measured afresh.
  <span key={latex} ref={fitToWidth} className="block w-full">
    {/* The side padding holds the 2px KaTeX hangs past a trailing subscript. */}
    <MathFormula latex={latex} displayMode={displayMode} className="px-[3px]" />
  </span>
);
