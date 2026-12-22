// Перевірка й очищення завантаженої картинки. Працює у Worker, без бібліотек.
// Приймаємо лише PNG, JPEG і WebP; EXIF, GPS, коментарі та дані після кінця файла викидаємо.
export const MAX_IMAGE_BYTES = 400 * 1024;
export const MAX_IMAGE_SIDE = 1024;

const ascii = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n));
const join = (parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
const sane = (w, h) => w > 0 && h > 0 && w <= MAX_IMAGE_SIDE && h <= MAX_IMAGE_SIDE;

/** @returns {{type: string, bytes: Uint8Array} | null} */
export function cleanImage(bytes) {
  try {
    if (bytes.length > MAX_IMAGE_BYTES) return null;
    return cleanPng(bytes) ?? cleanJpeg(bytes) ?? cleanWebp(bytes);
  } catch {
    return null; // обрізаний або зіпсований файл
  }
}

const PNG_KEEP = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND', 'sRGB', 'gAMA', 'cHRM', 'iCCP', 'sBIT']);
function cleanPng(b) {
  if (ascii(b, 0, 8) !== '\x89PNG\r\n\x1a\n') return null;
  const view = new DataView(b.buffer, b.byteOffset, b.length);
  const parts = [b.subarray(0, 8)];
  let data = false;
  for (let at = 8; at < b.length;) {
    const size = view.getUint32(at);
    const name = ascii(b, at + 4, 4);
    const end = at + 12 + size;
    if (end > b.length || (at === 8) !== (name === 'IHDR')) return null;
    if (name === 'IHDR' && !sane(view.getUint32(at + 8), view.getUint32(at + 12))) return null;
    if (name === 'IDAT') data = true;
    if (PNG_KEEP.has(name)) parts.push(b.subarray(at, end));
    if (name === 'IEND') return data ? { type: 'image/png', bytes: join(parts) } : null;
    at = end;
  }
  return null;
}

function cleanJpeg(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  const parts = [b.subarray(0, 2)];
  let framed = false;
  for (let at = 2; at + 4 <= b.length;) {
    if (b[at] !== 0xff) return null;
    const marker = b[at + 1];
    const end = at + 2 + ((b[at + 2] << 8) | b[at + 3]);
    if (end > b.length) return null;
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) {
      if (!sane((b[at + 7] << 8) | b[at + 8], (b[at + 5] << 8) | b[at + 6])) return null;
      framed = true;
    }
    if (marker === 0xda) {
      // Далі стиснені дані до кінця файла; усе після EOI відрізаємо
      let stop = b.length - 1;
      for (let i = end; i < b.length - 1; i++) if (b[i] === 0xff && b[i + 1] === 0xd9) { stop = i + 2; break; }
      if (!framed || b[stop - 2] !== 0xff || b[stop - 1] !== 0xd9) return null;
      parts.push(b.subarray(at, stop));
      return { type: 'image/jpeg', bytes: join(parts) };
    }
    const metadata = (marker >= 0xe1 && marker <= 0xef && marker !== 0xe2) || marker === 0xfe;
    if (!metadata) parts.push(b.subarray(at, end));
    at = end;
  }
  return null;
}

const WEBP_KEEP = new Set(['VP8X', 'VP8 ', 'VP8L', 'ALPH', 'ICCP']);
function cleanWebp(b) {
  if (ascii(b, 0, 4) !== 'RIFF' || ascii(b, 8, 4) !== 'WEBP') return null;
  const view = new DataView(b.buffer, b.byteOffset, b.length);
  const limit = Math.min(b.length, 8 + view.getUint32(4, true));
  const parts = [];
  let picture = false;
  for (let at = 12; at + 8 <= limit;) {
    const name = ascii(b, at, 4);
    const size = view.getUint32(at + 4, true);
    const end = at + 8 + size + (size & 1);
    if (at + 8 + size > limit) return null;
    const d = at + 8;
    if (name === 'ANIM' || name === 'ANMF') return null;
    if (name === 'VP8X') {
      if (!sane(1 + (b[d + 4] | (b[d + 5] << 8) | (b[d + 6] << 16)), 1 + (b[d + 7] | (b[d + 8] << 8) | (b[d + 9] << 16)))) return null;
      const chunk = b.slice(at, end);
      chunk[8] &= ~0x0c; // прапорці EXIF і XMP
      parts.push(chunk);
    } else if (WEBP_KEEP.has(name)) {
      if (name === 'VP8 ') {
        if (b[d + 3] !== 0x9d || b[d + 4] !== 0x01 || b[d + 5] !== 0x2a) return null;
        if (!sane(view.getUint16(d + 6, true) & 0x3fff, view.getUint16(d + 8, true) & 0x3fff)) return null;
        picture = true;
      }
      if (name === 'VP8L') {
        const bits = view.getUint32(d + 1, true);
        if (b[d] !== 0x2f || !sane((bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1)) return null;
        picture = true;
      }
      parts.push(b.subarray(at, Math.min(end, b.length)));
    }
    at = end;
  }
  if (!picture) return null;
  const body = join(parts);
  const head = new Uint8Array(12);
  head.set(b.subarray(0, 12));
  new DataView(head.buffer).setUint32(4, body.length + 4, true);
  return { type: 'image/webp', bytes: join([head, body]) };
}
