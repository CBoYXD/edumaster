import type { FormulaItem } from '../types/curriculum';

// These layouts keep one radical/fraction intact while breaking its sum or product into lines.
// Match the canonical expression too, so changing the underlying formula cannot leave stale math.
const layouts: Record<string, { original: string; multiline: string }> = {
  'm-vec-4': {
    original: String.raw`AB = \sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2 + (z_2 - z_1)^2}`,
    multiline: String.raw`AB = \sqrt{\begin{aligned}&(x_2 - x_1)^2\\&{}+ (y_2 - y_1)^2\\&{}+ (z_2 - z_1)^2\end{aligned}}`,
  },
  'm-vec-10': {
    original: String.raw`\cos\varphi = \frac{a_x b_x + a_y b_y + a_z b_z}{\sqrt{a_x^2+a_y^2+a_z^2}\cdot\sqrt{b_x^2+b_y^2+b_z^2}}`,
    multiline: String.raw`\cos\varphi = \frac{\begin{gathered}a_x b_x + a_y b_y\\{}+ a_z b_z\end{gathered}}{\begin{gathered}\sqrt{a_x^2+a_y^2+a_z^2}\\{}\cdot\sqrt{b_x^2+b_y^2+b_z^2}\end{gathered}}`,
  },
};

export function referenceFormulaLayout(formula: Pick<FormulaItem, 'id' | 'latex'>): string | undefined {
  const layout = layouts[formula.id];
  return layout?.original === formula.latex ? layout.multiline : undefined;
}
