// QR-листівка: код із заокругленими точками на барвистому тлі. Те саме полотно видно в діалозі й зберігається у PNG.
import { encode } from './vendor/uqr.js';
import { spriteUrl } from './effects.js';

/** ink має лишатися темним: код читається лише за сильного контрасту з білою карткою. */
export const QR_STYLES = {
  night: { sky: ['#1c1f63', '#5a3fa8', '#c65fae'], ink: ['#241c78', '#86247f'], text: '#fff', emoji: ['star', 'sparkling_heart', 'glowing_star'] },
  sunset: { sky: ['#ffa35c', '#ff5f7e', '#b03fa3'], ink: ['#a01f3c', '#6f1c78'], text: '#fff', emoji: ['red_heart', 'balloon', 'cherry_blossom'] },
  candy: { sky: ['#ffc1d9', '#ff86b5', '#c184ff'], ink: ['#a81451', '#5f1f9e'], text: '#4a0d3a', emoji: ['kiss_mark', 'cupcake', 'red_heart'] },
  mint: { sky: ['#c4f2cd', '#5fcfae', '#2f93b5'], ink: ['#0d5744', '#134a75'], text: '#073b33', emoji: ['tulip', 'butterfly', 'blossom'] },
  post: { sky: ['#dfeaf8', '#93b7ea', '#4c70c6'], ink: ['#1b2a5c', '#8e1d3a'], text: '#14204a', emoji: ['love_letter', 'gem_stone', 'star'] },
  clear: { ink: ['#111', '#111'], emoji: [] }, // без барвистого тла: білий квадрат на прозорому, щоб накласти на друковану листівку
};
export const STYLE_FOR = { months: 'night', birthday: 'sunset', love: 'candy', newyear: 'post', thanks: 'mint', flowers: 'sunset', sorry: 'post', miss: 'sunset', getwell: 'mint', success: 'sunset', wedding: 'candy', easter: 'mint' };

const W = 1080;
const H = 1380;
const PANEL = { x: 130, y: 300, w: 820, h: 900, r: 72 };
const CODE = { x: 220, y: 436, size: 640 };

const CLEAR = 1400; // сторона прозорої картинки, вистачає й для друку

const picture = async (src) => {
  const image = new Image();
  image.src = src;
  try { await image.decode(); return image; } catch { return null; }
};

/** @param {{url: string, style: string, hero: string, name: string, caption: string}} options hero: адреса картинки, cover: заповнити нею весь кружечок */
export async function drawQr(canvas, { url, style, hero, cover, name, caption }) {
  const { sky, ink, text, emoji } = QR_STYLES[style];
  const job = canvas.job = Symbol('qr');
  if (style === 'clear') {
    const gift = await picture(spriteUrl('wrapped_gift'));
    if (canvas.job === job) drawClear(canvas, encode(url, { ecc: 'H', border: 0 }).data, ink, gift);
    return;
  }
  const [face, heart, ...sprites] = await Promise.all([
    picture(hero), picture(spriteUrl('red_heart')), ...emoji.map((e) => picture(spriteUrl(e))),
    document.fonts.load(`700 90px Caveat`, name).catch(() => {}), document.fonts.load(`500 40px 'Golos Text'`, caption).catch(() => {}),
  ]);
  if (canvas.job !== job) return; // поки вантажилось, вибрали інше тло

  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  c.fillStyle = gradient(c, 0, 0, W, H, sky);
  c.fillRect(0, 0, W, H);
  pattern(c, sprites.slice(0, emoji.length).filter(Boolean));

  c.save();
  c.shadowColor = 'rgb(20 10 60 / .35)';
  c.shadowBlur = 60;
  c.shadowOffsetY = 24;
  c.fillStyle = '#fff';
  round(c, PANEL.x, PANEL.y, PANEL.w, PANEL.h, PANEL.r);
  c.fill();
  c.restore();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(W / 2, PANEL.y, 132, 0, Math.PI * 2);
  c.fill();
  if (face) {
    c.save();
    c.beginPath();
    c.arc(W / 2, PANEL.y, 118, 0, Math.PI * 2);
    c.fillStyle = gradient(c, W / 2 - 118, PANEL.y - 118, 236, 236, [sky[0], sky[1]]);
    c.fill();
    c.clip();
    const size = cover ? 240 : 200;
    c.drawImage(face, (W - size) / 2, PANEL.y - size / 2 + (cover ? 0 : 6), size, size);
    c.restore();
  }

  code(c, encode(url, { ecc: 'H', border: 0 }).data, ink, heart, CODE);

  c.textAlign = 'center';
  c.fillStyle = ink[0];
  line(c, name, "700 {}px Caveat, cursive", 88, PANEL.w - 120, W / 2, PANEL.y + PANEL.h - 52);
  c.fillStyle = text;
  line(c, caption, "500 {}px 'Golos Text', sans-serif", 42, W - 160, W / 2, H - 92);
}

function gradient(c, x, y, w, h, colors) {
  const g = c.createLinearGradient(x, y, x + w, y + h);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function round(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

/** Друкує рядок і зменшує шрифт, якщо він не влазить. */
function line(c, text, font, size, max, x, y) {
  do { c.font = font.replace('{}', size); size -= 4; } while (c.measureText(text).width > max && size > 24);
  c.fillText(text, x, y, max);
}

function pattern(c, sprites) {
  if (!sprites.length) return;
  let seed = 11; // завжди той самий візерунок
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let i = 0;
  c.save();
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 7; col++) {
      const size = 70 + random() * 56;
      c.save();
      c.translate((col + (row % 2 ? 0.5 : 0)) * 180 + (random() - 0.5) * 50, row * 172 + 20 + (random() - 0.5) * 40);
      c.rotate((random() - 0.5) * 0.9);
      c.globalAlpha = 0.5 + random() * 0.35;
      c.drawImage(sprites[i++ % sprites.length], -size / 2, -size / 2, size, size);
      c.restore();
    }
  }
  c.restore();
}

/** Лише код у білому квадраті з круглими кутами, далі прозоро. Білі поля потрібні й сканеру: на темній листівці без них ніяк. */
function drawClear(canvas, rows, ink, gift) {
  canvas.width = canvas.height = CLEAR;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  round(c, 0, 0, CLEAR, CLEAR, CLEAR * 0.15);
  c.fill();
  const size = CLEAR * 0.84;
  code(c, rows, ink, gift, { x: (CLEAR - size) / 2, y: (CLEAR - size) / 2, size }, 1.12);
}

/** box: де малювати код, scale: наскільки картинка в центрі заповнює своє віконце */
function code(c, rows, ink, heart, box, scale = 1) {
  const n = rows.length;
  const cell = box.size / n;
  const hole = Math.round(n * 0.08); // пів сторони віконця під серце; рівень H це витримує
  const mid = (n - 1) / 2;
  const finder = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  const inHole = (x, y) => Math.abs(x - mid) <= hole && Math.abs(y - mid) <= hole;
  const on = (x, y) => Boolean(rows[y]?.[x]) && !finder(x, y) && !inHole(x, y);

  c.fillStyle = gradient(c, box.x, box.y, box.size, box.size, ink);
  c.beginPath();
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!on(x, y)) continue;
      const up = on(x, y - 1), down = on(x, y + 1), left = on(x - 1, y), right = on(x + 1, y);
      const r = cell / 2;
      // Сусідні точки зливаються, вільні кути заокруглені; +0.4 ховає шви між ними
      c.roundRect(box.x + x * cell, box.y + y * cell, cell + (right ? 0.4 : 0), cell + (down ? 0.4 : 0),
        [up || left ? 0 : r, up || right ? 0 : r, down || right ? 0 : r, down || left ? 0 : r]);
    }
  }
  c.fill();

  for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    const x = box.x + fx * cell;
    const y = box.y + fy * cell;
    c.beginPath();
    c.roundRect(x, y, cell * 7, cell * 7, cell * 1.9);
    c.roundRect(x + cell, y + cell, cell * 5, cell * 5, cell * 1.1);
    c.fill('evenodd');
    round(c, x + cell * 2, y + cell * 2, cell * 3, cell * 3, cell * 0.8);
    c.fill();
  }
  if (heart) {
    const size = (hole * 2 + 0.6) * cell * scale;
    const center = box.size / 2;
    c.drawImage(heart, box.x + center - size / 2, box.y + center - size / 2, size, size);
  }
}

export async function saveCanvas(canvas, filename) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
