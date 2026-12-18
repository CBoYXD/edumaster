import * as THREE from 'three';
import type { ChoiceModel } from '../../battle/battlePresenter';

// No answer key: the server's public choice states drive every light and animation.
export interface DuelPad {
  roundId: string;
  question: string;
  number: number;
  picked: number;
  choices: ChoiceModel[];
  pick: (slot: number) => void;
  hovered: number;
}

export const padColors = ['#68b8ff', '#ffb34e', '#b898ff', '#48e2bb'];

export function padColor(pad: DuelPad, index: number) {
  switch (pad.choices[index]?.state) {
    case 'correct':
      return '#59ff83';
    case 'wrong':
      return '#ff4e5f';
    case 'picked':
      return '#ffffff';
    case 'locked':
      return '#516071';
    default:
      return padColors[index];
  }
}

export function digitSprite(index: number, size: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#07101c';
  ctx.beginPath();
  ctx.arc(64, 64, 59, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'white';
  ctx.stroke();
  ctx.fillStyle = 'white';
  ctx.textAlign = 'center';
  ctx.font = 'bold 80px monospace';
  ctx.fillText(String(index + 1), 64, 93);
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }),
  );
  sprite.scale.setScalar(size);
  return sprite;
}

export function drawKeypad(ctx: CanvasRenderingContext2D, pad: DuelPad, hover: number) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = '#041811';
  ctx.fillRect(0, 0, width, height);
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#60fbb2';
  const heading = '0' + pad.number + '  /  ' + pad.question;
  const split = heading.length > 56 ? heading.lastIndexOf(' ', 56) : -1;
  if (split > 0) {
    ctx.fillText(heading.slice(0, split), 60, 58, width - 120);
    ctx.fillText(heading.slice(split + 1), 60, 111, width - 120);
  } else ctx.fillText(heading, 60, 88, width - 120);
  pad.choices.forEach((choice, i) => {
    const y = height * (0.16 + i * 0.2);
    ctx.fillStyle = hover === i || pad.hovered === i ? '#154536' : '#0a2920';
    ctx.fillRect(52, y, width - 104, height * 0.18);
    ctx.strokeStyle = padColor(pad, i);
    ctx.lineWidth = 4;
    ctx.strokeRect(52, y, width - 104, height * 0.18);
    ctx.fillStyle = padColor(pad, i);
    ctx.font = 'bold 66px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('[' + (i + 1) + ']', 86, y + 102);
    ctx.font = 'bold 58px monospace';
    ctx.fillText(choice.label, 262, y + 100, width - 360);
  });
  ctx.fillStyle = 'rgba(0,0,0,.13)';
  for (let y = 0; y < height; y += 6) ctx.fillRect(0, y, width, 2);
}
