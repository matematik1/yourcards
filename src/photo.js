// Своя картинка: зменшуємо й перекодовуємо в браузері ще до надсилання.
import { MAX_IMAGE_BYTES } from './image.js';

const MAX_FILE = 15 * 1024 * 1024;
const SIDES = [640, 512, 400, 320];

/**
 * Фото без прозорості (kind: photo) стає квадратом у рамці,
 * вирізаний персонаж (kind: sticker) лишається без тла.
 * @returns {Promise<{blob: Blob, url: string, kind: 'photo'|'sticker'}>}
 */
export async function preparePhoto(file) {
  if (!file.type.startsWith('image/') || file.size > MAX_FILE) throw new Error('bad_image');
  const source = await load(file);
  const { kind, box } = inspect(source);
  for (const side of SIDES) {
    const canvas = draw(source, kind, box, side);
    // Safari не вміє кодувати WebP і мовчки віддає PNG: для фото тоді беремо JPEG
    let blob = await encode(canvas, 'image/webp', 0.86);
    if (blob?.type !== 'image/webp') blob = await encode(canvas, kind === 'photo' ? 'image/jpeg' : 'image/png', 0.86);
    if (blob && blob.size <= MAX_IMAGE_BYTES) return { blob, url: URL.createObjectURL(blob), kind };
  }
  throw new Error('bad_image');
}

const encode = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

async function load(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth) throw new Error('bad_image');
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Чи є прозоре тло, і де закінчується сам персонаж. */
function inspect(image) {
  const { naturalWidth: w, naturalHeight: h } = image;
  const k = Math.min(1, 200 / Math.max(w, h));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) });
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = c.getImageData(0, 0, canvas.width, canvas.height);
  let clear = 0;
  let left = canvas.width, top = canvas.height, right = 0, bottom = 0;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (data[(y * canvas.width + x) * 4 + 3] < 24) { clear += 1; continue; }
      left = Math.min(left, x); right = Math.max(right, x + 1);
      top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
    }
  }
  if (right <= left) throw new Error('bad_image'); // порожня картинка
  if (clear / (canvas.width * canvas.height) > 0.04) {
    return { kind: 'sticker', box: { x: left / k, y: top / k, w: (right - left) / k, h: (bottom - top) / k } };
  }
  // На вертикальних фото обличчя зазвичай угорі, тому зрізаємо більше знизу
  const side = Math.min(w, h);
  return { kind: 'photo', box: { x: (w - side) / 2, y: (h - side) * 0.3, w: side, h: side } };
}

function draw(image, kind, box, side) {
  const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side });
  const c = canvas.getContext('2d');
  if (kind === 'photo') { c.fillStyle = '#fff'; c.fillRect(0, 0, side, side); }
  const k = side / Math.max(box.w, box.h);
  const w = box.w * k;
  const h = box.h * k;
  c.imageSmoothingQuality = 'high';
  c.drawImage(image, box.x, box.y, box.w, box.h, (side - w) / 2, side - h, w, h);
  return canvas;
}
