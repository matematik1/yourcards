// Зберігає фінальну листівку картинкою: малює її на canvas так само, як її склав браузер.
import { renderCard } from './card.js';
import { el } from './dom.js';

const WIDTH = 432; // ширина листівки в CSS-пікселях; картинка виходить 1080 завширшки
const MIN_HEIGHT = 768;
const SCALE = 2.5;

/** @returns {Promise<Blob>} PNG із фінальним екраном листівки */
export async function cardImage(card, options = {}) {
  const host = el('div', { class: 'offscreen', 'aria-hidden': 'true' });
  host.style.width = `${WIDTH}px`;
  host.style.height = `${MIN_HEIGHT}px`;
  document.body.append(host);
  const quiet = { templateId: card.templateId, payload: { ...card.payload, effect: 'none' } };
  const { destroy } = renderCard(host, quiet, { ...options, revealed: true, still: true, frozen: true });
  try {
    const root = host.firstElementChild;
    const inner = root.querySelector('.card__inner');
    await Promise.all([document.fonts.ready, ...[...root.querySelectorAll('img')].map((img) => img.decode().catch(() => {}))]);
    // Довгий лист не прокрутиш на картинці, тож листівка росте під нього
    for (let i = 0; i < 5 && inner.scrollHeight > inner.clientHeight + 1; i++) host.style.height = `${host.clientHeight + inner.scrollHeight - inner.clientHeight}px`;
    const height = host.clientHeight;
    const canvas = Object.assign(document.createElement('canvas'), { width: WIDTH * SCALE, height: Math.round(height * SCALE) });
    const c = canvas.getContext('2d');
    c.scale(SCALE, SCALE);
    const origin = root.getBoundingClientRect();
    c.fillStyle = getComputedStyle(root).backgroundColor;
    c.fillRect(0, 0, WIDTH, height);
    await paint(c, root, origin, { width: WIDTH, height });
    return await new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('empty'))), 'image/png'));
  } finally {
    destroy();
    host.remove();
  }
}

async function paint(c, node, origin, size) {
  // Слова лежать над малюнком, як і на самій листівці
  const words = [];
  const walk = async (parent) => {
    for (const child of parent.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (child.data.trim()) words.push(child);
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const style = getComputedStyle(child);
      if (style.display === 'none' || style.visibility === 'hidden' || child.tagName === 'CANVAS') continue;
      if (child instanceof SVGSVGElement) await drawSvg(c, child, origin, size);
      else if (child.tagName === 'IMG') drawImage(c, child, style, origin);
      else {
        drawBox(c, child, style, origin);
        await walk(child);
      }
    }
  };
  await walk(node);
  words.forEach((text) => drawText(c, text, origin));
}

const place = (rect, origin) => [rect.left - origin.left, rect.top - origin.top, rect.width, rect.height];
const radiusOf = (style, w, h) => {
  const [value] = style.borderTopLeftRadius.split(' ');
  return Math.min(value.endsWith('%') ? (parseFloat(value) / 100) * w : parseFloat(value) || 0, w / 2, h / 2);
};

function drawBox(c, node, style, origin) {
  if (/^(transparent|rgba\(.*, 0\))$/.test(style.backgroundColor)) return;
  const [x, y, w, h] = place(node.getBoundingClientRect(), origin);
  c.save();
  if (style.boxShadow !== 'none') Object.assign(c, { shadowColor: 'rgba(0,0,0,.32)', shadowBlur: 22 * SCALE, shadowOffsetY: 8 * SCALE });
  c.fillStyle = style.backgroundColor;
  c.beginPath();
  c.roundRect(x, y, w, h, radiusOf(style, w, h));
  c.fill();
  c.restore();
}

function drawImage(c, img, style, origin) {
  if (!img.naturalWidth) return;
  const [x, y, w, h] = place(img.getBoundingClientRect(), origin);
  const edge = parseFloat(style.borderTopWidth) || 0;
  const cover = style.objectFit === 'cover';
  const k = (cover ? Math.max : Math.min)((w - edge * 2) / img.naturalWidth, (h - edge * 2) / img.naturalHeight);
  const [iw, ih] = [img.naturalWidth * k, img.naturalHeight * k];
  c.save();
  c.globalAlpha = Number(style.opacity);
  c.imageSmoothingQuality = 'high';
  if (edge) {
    c.fillStyle = style.borderTopColor;
    c.beginPath();
    c.roundRect(x, y, w, h, radiusOf(style, w, h));
    c.fill();
  }
  c.beginPath();
  c.roundRect(x + edge, y + edge, w - edge * 2, h - edge * 2, img.classList.contains('card__bg') ? 0 : Math.max(0, radiusOf(style, w, h) - edge));
  c.clip();
  c.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  c.restore();
}

/* Рядки беремо з розкладки браузера, тож переноси збігаються з листівкою */
function drawText(c, node, origin) {
  const style = getComputedStyle(node.parentElement);
  const range = document.createRange();
  const lines = [];
  let at = 0;
  for (const char of node.data) {
    range.setStart(node, at);
    range.setEnd(node, at + char.length);
    at += char.length;
    const rect = range.getClientRects()[0];
    if (!rect || char === '\n') continue;
    const last = lines.at(-1);
    if (last && Math.abs(last.top - rect.top) < rect.height / 2) last.text += char;
    else lines.push({ text: char, left: rect.left, top: rect.top, height: rect.height });
  }
  c.save();
  c.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  c.fillStyle = style.color;
  c.textBaseline = 'alphabetic';
  for (const { text, left, top, height } of lines) {
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = c.measureText(text);
    const [x, y] = [left - origin.left, top - origin.top + (height - up - down) / 2 + up];
    if (style.textShadow !== 'none') {
      Object.assign(c, { shadowColor: style.textShadow.match(/^(rgba?|color)\([^)]*\)/)?.[0] ?? 'transparent', shadowBlur: 9 * SCALE });
      for (let i = 0; i < 3; i++) c.fillText(text, x, y);
      c.shadowColor = 'transparent';
    }
    c.fillText(text, x, y);
  }
  c.restore();
}

/* ---------- SVG: стилі зі сторінки переносимо в атрибути, картинки вкладаємо всередину ---------- */
const COPIED = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-opacity', 'fill-opacity', 'opacity', 'stop-color', 'stop-opacity'];
const files = new Map();

function dataUrl(href) {
  if (!files.has(href)) {
    files.set(href, fetch(href).then((res) => res.blob()).then((blob) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    })));
  }
  return files.get(href);
}

/** CSS transform разом із transform-origin однією матрицею. */
function matrixOf(node, style) {
  if (style.transform === 'none') return null;
  const [ox, oy] = style.transformOrigin.split(' ').map(parseFloat);
  let [x, y] = [ox || 0, oy || 0];
  if (style.transformBox === 'fill-box') {
    const box = node.getBBox();
    x += box.x;
    y += box.y;
  }
  const m = new DOMMatrix().translate(x, y).multiply(new DOMMatrix(style.transform)).translate(-x, -y);
  return `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map((v) => v.toFixed(4)).join(' ')})`;
}

async function drawSvg(c, source, origin, { width, height }) {
  const copy = source.cloneNode(true);
  const from = source.querySelectorAll('*');
  const to = copy.querySelectorAll('*');
  const jobs = [];
  from.forEach((node, i) => {
    const style = getComputedStyle(node);
    for (const name of COPIED) to[i].setAttribute(name, style.getPropertyValue(name));
    const matrix = matrixOf(node, style);
    if (matrix) to[i].setAttribute('transform', matrix); else to[i].removeAttribute('transform');
    if (style.filter !== 'none') to[i].setAttribute('filter', 'url(#soft)');
    to[i].removeAttribute('class');
    to[i].removeAttribute('style');
    if (node.localName === 'image') jobs.push(dataUrl(node.getAttribute('href')).then((href) => to[i].setAttribute('href', href)));
  });
  await Promise.all(jobs);
  // Свічки на згадку лишаємо запаленими, решту прихованого прибираємо
  from.forEach((node, i) => { if (!node.matches('.flame, defs, defs *, clipPath, clipPath *') && getComputedStyle(node).display === 'none') to[i].remove(); });

  // Полотно малюнка розширюємо на всю листівку: дещо виходить за його межі
  const m = source.getScreenCTM();
  const at = (px, py) => [(px - m.e) / m.a, (py - m.f) / m.d];
  const [x0, y0] = at(origin.left, origin.top);
  const [x1, y1] = at(origin.left + width, origin.top + height);
  copy.setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
  copy.setAttribute('width', width * SCALE);
  copy.setAttribute('height', height * SCALE);
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.removeAttribute('class');
  copy.insertAdjacentHTML('afterbegin', '<filter id="soft" x="-20%" y="-120%" width="140%" height="340%"><feGaussianBlur stdDeviation="5"/></filter>');
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  // Safari малює вкладені картинки лише з другого разу
  await new Promise((resolve) => setTimeout(resolve, 60));
  c.drawImage(image, 0, 0, width, height);
}

/** На телефоні відкриває меню «Поділитися» з картинкою, інакше завантажує файл. */
export async function saveCard(card, options, filename) {
  const blob = await cardImage(card, options);
  const file = new File([blob], filename, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (err) {
      if (err.name === 'AbortError') return undefined; // людина закрила меню
    }
  }
  const link = el('a', { href: URL.createObjectURL(blob), download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  return undefined;
}
