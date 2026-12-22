// QR-код посилання: SVG для екрана і PNG для збереження.
import { encode } from './vendor/uqr.js';

const QUIET = 4; // біле поле навколо коду, без нього сканери помиляються
const COLOR = '#1b2a5c';

const matrix = (text) => encode(text, { ecc: 'M', border: QUIET }).data;

export function qrSvg(text) {
  const rows = matrix(text);
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${rows.length} ${rows.length}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('fill', COLOR);
  path.setAttribute('d', rows.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join(''));
  svg.append(path);
  return svg;
}

export async function saveQr(text, filename) {
  const rows = matrix(text);
  const cell = Math.ceil(1024 / rows.length);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = cell * rows.length;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = COLOR;
  rows.forEach((row, y) => row.forEach((on, x) => { if (on) c.fillRect(x * cell, y * cell, cell, cell); }));
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
