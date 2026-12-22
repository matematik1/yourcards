// Своя картинка: зменшуємо й перекодовуємо в браузері ще до надсилання.
import { MAX_IMAGE_BYTES, MAX_MOVING_BYTES, cleanImage } from './image.js';
import { firstFrame } from './media.js';

const MAX_FILE = 15 * 1024 * 1024;
const SIDES = [900, 720, 512, 320];

/**
 * Фото без прозорості (kind: photo) стає квадратом у рамці,
 * вирізаний персонаж (kind: sticker) лишається без тла.
 * Однотонне тло малюнка прибираємо самі, якщо cut не вимкнено.
 * GIF, анімований WebP і відео йдуть як є: canvas лишив би від них один кадр.
 * @returns {Promise<{blob: Blob, url: string, poster: string, kind: 'photo'|'sticker', file: File, plain: boolean, cut: boolean}>}
 */
export async function preparePhoto(file, cut = true) {
  if (file.size > MAX_FILE) throw new Error(file.type.startsWith('video/') ? 'too_heavy' : 'bad_image');
  const parsed = cleanImage(new Uint8Array(await file.arrayBuffer()), { anySize: true });
  if (parsed?.moving) return prepareMoving(file, parsed);
  if (!file.type.startsWith('image/') || (!parsed && file.type === 'image/gif')) throw new Error('bad_image');
  const image = await load(file);
  const clean = cutBackground(image);
  const source = cut && clean ? clean : image;
  const { kind, box } = inspect(source);
  for (const side of SIDES) {
    const canvas = draw(source, kind, box, side);
    // Safari не вміє кодувати WebP і мовчки віддає PNG: для фото тоді беремо JPEG
    let blob = await encode(canvas, 'image/webp', 0.86);
    if (blob?.type !== 'image/webp') blob = await encode(canvas, kind === 'photo' ? 'image/jpeg' : 'image/png', 0.86);
    if (blob && blob.size <= MAX_IMAGE_BYTES) return { ...withUrls({ blob, kind }), file, plain: Boolean(clean), cut };
  }
  throw new Error('bad_image');
}

async function prepareMoving(file, { type, bytes }) {
  if (bytes.length > MAX_MOVING_BYTES) throw new Error('too_heavy');
  const blob = new Blob([bytes], { type });
  const video = type === 'video/mp4';
  const url = URL.createObjectURL(blob);
  try {
    const frame = await firstFrame(url, video);
    const kind = video ? 'photo' : inspect(await load(frame)).kind;
    return { ...withUrls({ blob, kind, frame }), file, plain: false, cut: false };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Адреси для показу. frame є лише в анімацій: це їхній перший кадр. */
export function withUrls(item) {
  const url = URL.createObjectURL(item.blob);
  return { ...item, url, poster: item.frame ? URL.createObjectURL(item.frame) : url, video: item.blob.type === 'video/mp4', moving: Boolean(item.frame) };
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

const sizeOf = (image) => [image.naturalWidth || image.width, image.naturalHeight || image.height];

/**
 * Прибирає однотонне тло: заливка йде від країв, тому такий самий колір усередині малюнка лишається.
 * @returns {HTMLCanvasElement|null} null, якщо тло не однотонне або вже прозоре
 */
function cutBackground(image) {
  const [iw, ih] = sizeOf(image);
  const k = Math.min(1, 900 / Math.max(iw, ih));
  const w = Math.max(1, Math.round(iw * k));
  const h = Math.max(1, Math.round(ih * k));
  if (w < 16 || h < 16) return null;
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const c = canvas.getContext('2d', { willReadFrequently: true });
  // Скриншоти часто мають по краю чужу рамку в піксель: два крайні пікселі зрізаємо
  c.drawImage(image, 2, 2, iw - 4, ih - 4, 0, 0, w, h);
  const pixels = c.getImageData(0, 0, w, h);
  const { data } = pixels;

  const edge = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
  if (edge.some((i) => data[i * 4 + 3] < 250)) return null;
  const tone = [0, 1, 2].map((n) => edge.map((i) => data[i * 4 + n]).sort((a, b) => a - b)[edge.length >> 1]);
  const far = (i) => Math.max(...tone.map((v, n) => Math.abs(data[i * 4 + n] - v)));
  if (edge.filter((i) => far(i) <= 14).length < edge.length * 0.9) return null;

  const gone = new Uint8Array(w * h);
  const queue = edge.filter((i) => far(i) <= 34);
  for (const i of queue) gone[i] = 1;
  for (let at = 0; at < queue.length; at++) {
    const i = queue[at];
    const x = i % w;
    for (const next of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (next < 0 || next >= gone.length || gone[next] || far(next) > 34) continue;
      gone[next] = 1;
      queue.push(next);
    }
  }
  if (queue.length > gone.length * 0.97) return null;
  // Край мʼякий: пікселі поруч із прибраним тлом напівпрозорі й без його кольору
  for (let i = 0; i < gone.length; i++) {
    if (gone[i]) { data[i * 4 + 3] = 0; continue; }
    const x = i % w;
    if (!((x > 0 && gone[i - 1]) || (x < w - 1 && gone[i + 1]) || gone[i - w] || gone[i + w])) continue;
    const alpha = Math.min(1, Math.max(0.25, far(i) / 110));
    for (let n = 0; n < 3; n++) data[i * 4 + n] = (data[i * 4 + n] - tone[n] * (1 - alpha)) / alpha;
    data[i * 4 + 3] = alpha * 255;
  }
  c.putImageData(pixels, 0, 0);
  return canvas;
}

/** Чи є прозоре тло, і де закінчується сам персонаж. */
function inspect(image) {
  const [w, h] = sizeOf(image);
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
