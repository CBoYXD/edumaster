// Run with Bun, librsvg, ImageMagick and Noto Sans when the source icon changes.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../frontend/public/', import.meta.url));
const icon = readFileSync(join(cwd, 'icon.svg'), 'utf8');
const gold = '#f5b83d';

function render(file, width, options = [], input = icon) {
  execFileSync('rsvg-convert', ['-w', String(width), '-o', file, ...options], { cwd, input });
}

const tmp = mkdtempSync(join(tmpdir(), 'mogformulas-'));
try {
  const sizes = [16, 32, 48].map((size) => {
    const path = join(tmp, size + '.png');
    render(path, size);
    return path;
  });
  execFileSync('magick', [...sizes, 'favicon.ico'], { cwd });
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

render('apple-touch-icon.png', 180, ['-b', gold]);
render('pwa-192x192.png', 192);
render('pwa-512x512.png', 512);
// Keep the entire stroke inside the central safe circle on adaptive launchers.
render('pwa-maskable-512x512.png', 416, [
  '-b',
  gold,
  '--page-width',
  '512',
  '--page-height',
  '512',
  '--left',
  '48',
  '--top',
  '48',
]);

// A family of rotated ellipses for link previews.
const curves = Array.from({ length: 35 }, (_, i) => {
  const offset = 140 * Math.cos((i / 34) * Math.PI * 0.94);
  return `<ellipse rx="330" ry="132" transform="rotate(${i * 4}) translate(${offset} 0)"/>`;
});

const cover = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640" font-family="Noto Sans">
  <defs>
    <linearGradient id="gold" x2=".8" y2="1">
      <stop stop-color="#ffdc8e"/>
      <stop offset=".48" stop-color="${gold}"/>
      <stop offset="1" stop-color="#bc6119"/>
    </linearGradient>
  </defs>
  <rect width="1280" height="640" fill="#0a0b0d"/>
  <g transform="translate(1086 358) rotate(-33)" fill="none" stroke="url(#gold)" stroke-width="2.3">
    ${curves.join('\n')}
  </g>
  <g transform="translate(92 234) scale(.9)">
    ${icon.replace('<svg ', '<svg width="96" height="96" ')}
    <text x="118" y="76" font-size="84" font-weight="700" letter-spacing="-3.8" fill="#fafafa">mogformulas</text>
  </g>
  <text x="93" y="385" font-size="33" font-weight="500" letter-spacing="-.9" fill="#c6c6cb">Математика й фізика для 7–11 класів</text>
</svg>`;
render('mogformulas.png', 1280, [], cover);
