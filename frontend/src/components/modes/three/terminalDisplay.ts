import { APP_NAME } from '../../../brand';
import type { TerminalSmartPuzzle } from '../../../engine/modeActions';

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let row = '';
  for (const word of text.split(/\s+/)) {
    const next = (row ? row + ' ' : '') + word;
    if (row && ctx.measureText(next).width > width) {
      lines.push(row);
      row = word;
    } else row = next;
  }
  return [...lines, row];
}

export function drawTerminalScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  puzzle: TerminalSmartPuzzle,
  typed: string,
  boot: number,
  cursor: boolean,
  result: { success: boolean; log: string } | null,
  integrity: number,
) {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#10202b');
  bg.addColorStop(0.48, '#08131c');
  bg.addColorStop(1, '#041018');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const mono = '"JetBrains Mono",monospace';
  const ink = '#dbebf6',
    accent = '#55efc4',
    muted = '#93afc7';
  const draw = (
    text: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    bold = false,
    width = w - 120,
  ) => {
    ctx.fillStyle = color;
    ctx.font = (bold ? 'bold ' : '') + size + 'px ' + mono;
    ctx.fillText(text, x, y, width);
  };
  if (boot < 0.2) {
    draw(`❯ ${APP_NAME}`, 60, h / 2, 44, accent, true);
    ctx.fillRect(60, h / 2 + 24, (w - 120) * boot * 5, 6);
    return;
  }
  ctx.fillStyle = '#162936';
  ctx.fillRect(0, 0, w, 94);
  ctx.fillStyle = accent;
  ctx.fillRect(46, 30, 9, 36);
  draw('ТЕРМІНАЛ   /   ' + puzzle.targetLayer, 80, 61, 36, ink, true);
  ctx.textAlign = 'right';
  draw('ЗАХИСТ ' + integrity + '%', w - 52, 61, 33, accent, true);
  ctx.textAlign = 'left';
  const lines = puzzle.promptLines;
  const step = Math.min(66, 388 / lines.length);
  lines.forEach((line, i) => {
    const y = 160 + i * step;
    const title = i === 0;
    if (!title && i % 2 === 0) {
      ctx.fillStyle = '#ffffff08';
      ctx.fillRect(40, y - step * 0.73, w - 80, step);
    }
    draw(
      line,
      58,
      y,
      title ? 36 : 42,
      title ? accent : i === 1 && lines.length > 3 ? muted : ink,
      title,
    );
  });
  ctx.fillStyle = '#f0b25114';
  ctx.fillRect(40, 521, w - 80, 145);
  ctx.fillStyle = '#c49752';
  ctx.fillRect(40, 521, 6, 145);
  ctx.font = 'bold 41px sans-serif';
  ctx.fillStyle = '#ffdb97';
  const clue = wrap(ctx, puzzle.clueText, w - 150);
  clue.forEach((part, i) =>
    ctx.fillText(part, 73, 606 + (i - (clue.length - 1) / 2) * 48, w - 140),
  );
  ctx.fillStyle = '#020a10';
  ctx.fillRect(40, 690, w - 80, 102);
  ctx.strokeStyle = result && !result.success ? '#ff7969' : accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(40, 690, w - 80, 102);
  draw('❯', 69, 757, 46, accent, true);
  const entry = typed.slice(-42);
  draw(entry, 125, 757, 44, ink, true, w - 218);
  if (cursor && !result) {
    ctx.fillStyle = accent;
    ctx.fillRect(130 + ctx.measureText(entry).width, 718, 18, 49);
  }
  if (result) draw(result.log, 48, 862, 38, result.success ? accent : '#ff8e81', true);
  else {
    draw('Дії    kill    breach    decrypt', 50, 860, 34, muted);
    ctx.textAlign = 'right';
    draw('ENTER   ↵', w - 48, 860, 35, ink, true);
    ctx.textAlign = 'left';
  }
}
