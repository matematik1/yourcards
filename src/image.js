// Перевірка й очищення завантаженої картинки чи короткого відео. Працює і у Worker, і в браузері, без бібліотек.
// Приймаємо PNG, JPEG, WebP, GIF і MP4 (H.264); EXIF, GPS, коментарі, звук та дані після кінця файла викидаємо.
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_MOVING_BYTES = 3 * 1024 * 1024; // GIF, анімований WebP, MP4
export const MAX_IMAGE_SIDE = 1024;
const MAX_VIDEO_SIDE = 1920;
const MAX_FRAMES = 1000;

const ascii = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n));
const join = (parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
const sane = (w, h, max = MAX_IMAGE_SIDE) => w > 0 && h > 0 && w <= max && h <= max;

/**
 * anySize: лише розібрати файл, не дивлячись на вагу. Так браузер відрізняє завелику анімацію від зіпсованого файла.
 * @returns {{type: string, bytes: Uint8Array, moving?: boolean} | null}
 */
export function cleanImage(bytes, { anySize = false } = {}) {
  try {
    if (!anySize && bytes.length > MAX_MOVING_BYTES) return null;
    const clean = cleanPng(bytes) ?? cleanJpeg(bytes) ?? cleanWebp(bytes) ?? cleanGif(bytes) ?? cleanMp4(bytes);
    return !clean || anySize || clean.moving || clean.bytes.length <= MAX_IMAGE_BYTES ? clean : null;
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
      for (let i = b.indexOf(0xff, end); i >= 0 && i < b.length - 1; i = b.indexOf(0xff, i + 1)) if (b[i + 1] === 0xd9) { stop = i + 2; break; }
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

const WEBP_KEEP = new Set(['VP8X', 'VP8 ', 'VP8L', 'ALPH', 'ICCP', 'ANIM']);
const u24 = (b, at) => b[at] | (b[at + 1] << 8) | (b[at + 2] << 16);
function cleanWebp(b) {
  if (ascii(b, 0, 4) !== 'RIFF' || ascii(b, 8, 4) !== 'WEBP') return null;
  const view = new DataView(b.buffer, b.byteOffset, b.length);
  const limit = Math.min(b.length, 8 + view.getUint32(4, true));
  const parts = [];
  let picture = false;
  let frames = 0;
  for (let at = 12; at + 8 <= limit;) {
    const name = ascii(b, at, 4);
    const size = view.getUint32(at + 4, true);
    const end = at + 8 + size + (size & 1);
    if (at + 8 + size > limit) return null;
    const d = at + 8;
    if (name === 'ANMF') {
      if (++frames > MAX_FRAMES || !sane(1 + u24(b, d + 6), 1 + u24(b, d + 9))) return null;
      // Усередині кадру теж може бути лише зображення
      for (let sub = d + 16; sub < d + size;) {
        const inner = view.getUint32(sub + 4, true);
        if (!['ALPH', 'VP8 ', 'VP8L'].includes(ascii(b, sub, 4)) || sub + 8 + inner > d + size) return null;
        sub += 8 + inner + (inner & 1);
      }
      parts.push(b.subarray(at, end));
    }
    if (name === 'VP8X') {
      if (!sane(1 + u24(b, d + 4), 1 + u24(b, d + 7))) return null;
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
  if (picture === frames > 0) return null; // або одна картинка, або кадри
  const body = join(parts);
  const head = new Uint8Array(12);
  head.set(b.subarray(0, 12));
  new DataView(head.buffer).setUint32(4, body.length + 4, true);
  return { type: 'image/webp', bytes: join([head, body]), ...(frames && { moving: true }) };
}

/** GIF: лишаємо кадри, їхній час і повтор; коментарі, XMP та інші вставки викидаємо. */
function cleanGif(b) {
  if (!['GIF87a', 'GIF89a'].includes(ascii(b, 0, 6)) || !sane(b[6] | (b[7] << 8), b[8] | (b[9] << 8))) return null;
  const colours = (flags) => (flags & 0x80 ? 3 * (2 << (flags & 7)) : 0);
  const skip = (at) => {
    while (b[at]) at += b[at] + 1;
    if (at >= b.length) throw new Error('truncated');
    return at + 1;
  };
  let at = 13 + colours(b[10]);
  const parts = [b.subarray(0, at)];
  let frames = 0;
  while (at < b.length && b[at] !== 0x3b) {
    let end;
    let keep = true;
    if (b[at] === 0x2c) {
      if (++frames > MAX_FRAMES || !sane(b[at + 5] | (b[at + 6] << 8), b[at + 7] | (b[at + 8] << 8))) return null;
      end = skip(at + 11 + colours(b[at + 9]));
    } else if (b[at] === 0x21) {
      end = skip(at + 2);
      const loop = b[at + 1] === 0xff && ['NETSCAPE2.0', 'ANIMEXTS1.0'].includes(ascii(b, at + 3, 11)) && end - at === 19;
      keep = b[at + 1] === 0xf9 || loop;
    } else return null;
    if (keep) parts.push(b.subarray(at, end));
    at = end;
  }
  if (!frames) return null;
  parts.push(new Uint8Array([0x3b]));
  return { type: 'image/gif', bytes: join(parts), ...(frames > 1 && { moving: true }) };
}

/**
 * MP4 з одним відео H.264. Розміщення даних не міняємо, бо на нього посилається сам файл:
 * усе зайве (GPS, назви, дати) та звук затираємо нулями на місці.
 */
function cleanMp4(source) {
  if (ascii(source, 4, 4) !== 'ftyp' || ascii(source, 8, 4) === 'qt  ') return null;
  const b = source.slice();
  const view = new DataView(b.buffer);
  const boxes = (from, to) => {
    const list = [];
    for (let at = from; at < to;) {
      let size = view.getUint32(at);
      let head = 8;
      if (size === 1) { size = Number(view.getBigUint64(at + 8)); head = 16; }
      if (size === 0) size = to - at;
      if (size < head || at + size > to || list.length > 200) throw new Error('bad box');
      list.push({ name: ascii(b, at + 4, 4), at, body: at + head, end: at + size });
      at += size;
    }
    return list;
  };
  const inside = (box, name) => (box ? boxes(box.body, box.end).find((x) => x.name === name) : undefined);
  const wipe = (box) => { for (let i = 0; i < 4; i++) b[box.at + 4 + i] = 'free'.charCodeAt(i); b.fill(0, box.body, box.end); };
  const only = (box, names) => boxes(box.body, box.end).filter((x) => names.includes(x.name) || wipe(x));
  const undate = (box) => b.fill(0, box.body + 4, box.body + 4 + (b[box.body] === 1 ? 16 : 8));

  const file = boxes(0, b.length);
  const moov = file.find((x) => x.name === 'moov');
  if (!moov || !file.some((x) => x.name === 'mdat') || file.some((x) => x.name === 'moof')) return null;
  for (const box of file) if (!['ftyp', 'moov', 'mdat', 'free'].includes(box.name)) wipe(box);
  for (const box of file) if (box.name === 'free') b.fill(0, box.body, box.end);

  let videos = 0;
  for (const box of only(moov, ['mvhd', 'trak'])) {
    if (box.name === 'mvhd') { undate(box); continue; }
    const mdia = inside(box, 'mdia');
    const hdlr = inside(mdia, 'hdlr');
    const stbl = inside(inside(mdia, 'minf'), 'stbl');
    if (!hdlr || !stbl) return null;
    if (ascii(b, hdlr.body + 8, 4) !== 'vide') {
      wipeSamples(stbl);
      wipe(box);
      continue;
    }
    const entry = inside(stbl, 'stsd').body + 8;
    if (++videos > 1 || !['avc1', 'avc3'].includes(ascii(b, entry + 4, 4))) return null;
    if (!sane(view.getUint16(entry + 32), view.getUint16(entry + 34), MAX_VIDEO_SIDE)) return null;
    for (const part of only(box, ['tkhd', 'edts', 'mdia'])) if (part.name === 'tkhd') undate(part);
    for (const part of only(mdia, ['mdhd', 'hdlr', 'minf'])) if (part.name === 'mdhd') undate(part);
    b.fill(0, hdlr.body + 24, hdlr.end); // назва програми, що записала відео
  }
  return videos ? { type: 'video/mp4', bytes: b, moving: true } : null;

  /** Затирає дані доріжки, яка не є відео: звук, координати з камери, субтитри. */
  function wipeSamples(stbl) {
    const table = (name) => {
      const box = inside(stbl, name);
      return box && { at: box.body, count: view.getUint32(box.body + 4), room: box.end - box.body };
    };
    const wide = table('co64');
    const chunks = wide ?? table('stco');
    const [runs, sizes] = [table('stsc'), table('stsz')];
    if (!chunks || !runs || !sizes) throw new Error('no table');
    const step = wide ? 8 : 4;
    const same = view.getUint32(sizes.at + 4);
    const total = view.getUint32(sizes.at + 8);
    if (8 + chunks.count * step > chunks.room || 8 + runs.count * 12 > runs.room || (!same && 12 + total * 4 > sizes.room)) throw new Error('bad table');
    let run = 0;
    let sample = 0;
    for (let i = 0; i < chunks.count && sample < total; i++) {
      while (run + 1 < runs.count && view.getUint32(runs.at + 8 + (run + 1) * 12) <= i + 1) run += 1;
      const until = Math.min(total, sample + view.getUint32(runs.at + 12 + run * 12));
      let size = 0;
      if (same) size = (until - sample) * same;
      else for (let k = sample; k < until; k++) size += view.getUint32(sizes.at + 12 + k * 4);
      sample = until;
      const from = wide ? Number(view.getBigUint64(chunks.at + 8 + i * 8)) : view.getUint32(chunks.at + 8 + i * 4);
      if (from + size > b.length) throw new Error('bad chunk');
      b.fill(0, from, from + size);
    }
  }
}
