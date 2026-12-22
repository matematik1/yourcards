// Рендер листівки. Той самий код малює і прев'ю в конструкторі, і сторінку отримувача.
import { CUSTOM_HEROES, LIVE_HEROES, TEMPLATES, heartsFor } from '../assets/templates.js';
import { ART, CHEST, EGGS, RINGS, TREATS, backdropUrl, bouquetSpots, flameSpots } from '../assets/art.js';
import { CARD, fill, togetherText } from './i18n.js';
import { Effects, spriteUrl } from './effects.js';
import { Rain } from './rain.js';
import { el, svg } from './dom.js';
import { addGates } from './games.js';
import { makeWriter } from './typing.js';

export const heroUrl = (id, type = 'webp') => new URL(`../assets/characters/${id}.${type}`, import.meta.url).href;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** photo: { url, poster, video } зі своєю картинкою. frozen: лише перший кадр, без руху. */
function heroImage(id, cls, photo, frozen = calm()) {
  const custom = CUSTOM_HEROES.includes(id);
  if (LIVE_HEROES.includes(id)) photo = { url: heroUrl(id, 'mp4'), poster: heroUrl(id), video: true };
  const framed = id === 'photo' || LIVE_HEROES.includes(id);
  const look = `hero ${cls}${framed ? ' hero--photo' : ''}`;
  if (photo?.video && !frozen) {
    const video = el('video', { class: look, poster: photo.poster, playsinline: true, loop: true, disablepictureinpicture: true, 'aria-hidden': 'true', width: 320, height: 320 });
    video.muted = true; // без цього браузер не запустить відео сам
    video.autoplay = true;
    video.src = photo.url;
    return video;
  }
  const src = !custom ? heroUrl(id) : (frozen ? photo?.poster : photo?.url) || spriteUrl('love_letter');
  const image = el('img', { class: look, src, alt: '', width: 320, height: 320, draggable: 'false' });
  // Якщо своєї картинки немає, замість порожнечі буде конверт
  const spare = () => { image.classList.remove('hero--photo'); image.src = spriteUrl('love_letter'); };
  if (custom && !photo?.url) image.classList.remove('hero--photo');
  if (custom) image.addEventListener('error', spare, { once: true });
  return image;
}

// Де в листівці є свій звір, персонаж може його заступити; інакше він стоїть поруч як ведучий
const canSwap = (templateId) => TEMPLATES[templateId].fields.some((f) => f.name === 'heroPlace');

/**
 * @param {HTMLElement} host контейнер із заданими розмірами
 * @param {{templateId: string, payload: object}} card дані, що пройшли validateCard
 * @param {{revealed?: boolean, still?: boolean, gates?: ('cover'|'games'|string)[], photo?: {url: string, poster: string|null, video: boolean}, frozen?: boolean, openMoment?: number, onReveal?: () => void}} options
 */
export function renderCard(host, { templateId, payload: p }, options = {}) {
  const t = CARD[p.lang];
  const canvas = el('canvas', { class: 'card__fx', 'aria-hidden': 'true' });
  const inner = el('div', { class: 'card__inner' });
  const root = el('article', {
    class: `card card--${templateId}${options.still ? ' is-still' : ''}`,
    'data-theme': p.theme, 'data-stage': 'intro', 'data-typing': p.typing, lang: p.lang,
  }, el('img', { class: 'card__bg', src: backdropUrl(templateId, p.theme), alt: '', width: 720, height: 1280, draggable: 'false' }), inner, canvas);
  host.replaceChildren(root);

  const fx = new Effects(canvas, p.effect, { ambient: templateId !== 'sorry', motion: p.motion });
  const cleanups = [() => fx.destroy()];
  const writes = p.typing !== 'none' && !options.still && !options.frozen && !calm();
  const writer = writes ? makeWriter(root, p.typing, p.typingSpeed) : null;
  if (writer) {
    root.classList.add('is-writing');
    cleanups.push(writer.destroy);
  }
  const body = el('div', { class: 'card__body', 'aria-live': 'polite' });
  const art = el('div', { class: 'card__art' }, svg(ART[templateId](p)));

  const picture = (cls) => heroImage(p.hero, cls, options.photo, options.frozen || calm());
  const inScene = p.hero !== 'none' && canSwap(templateId) && p.heroPlace !== 'beside';
  const beside = p.hero !== 'none' && !inScene;
  if (inScene) {
    root.classList.add('has-hero');
    art.append(picture('hero--scene'));
  }

  const ctx = {
    p, t, root, inScene, beside, picture,
    write: (nodes, delay) => writer?.write(nodes, delay),
    puzzlePicture: () => [
      el('img', { class: 'piece__bg', src: backdropUrl(templateId, p.theme), alt: '', draggable: 'false' }),
      p.hero === 'none' ? el('span', { class: 'piece__art' }, svg(ART[templateId](p))) : heroImage(p.hero, 'piece__hero', options.photo, true),
    ],
    letter: () => letter(p, beside && picture('hero--peek')),
    hint: (text) => (beside ? guide(picture('hero--guide'), text) : hint(text)), inner, art, body, fx, options, cleanups,
    reveal({ silent = false } = {}) {
      if (root.dataset.stage === 'final') return;
      root.dataset.stage = 'final';
      ctx.onFinal?.();
      fx.fillAmbient();
      body.replaceChildren(ctx.letter());
      ctx.write([...body.querySelectorAll('.letter__text, .letter__from')], 550);
      if (!silent) {
        fx.burst();
        options.onReveal?.();
      }
    },
  };

  inner.append(el('p', { class: 'card__to', text: p.to || t.to }));
  SCENES[templateId](ctx);
  if (options.revealed) ctx.reveal({ silent: true });
  else addGates(ctx, options.gates ?? ['cover', 'games'], () => ctx.write([inner.querySelector('.card__title')], 250));

  return { reveal: ctx.reveal, destroy: () => cleanups.forEach((fn) => fn()) };
}

const letter = (p, hero) =>
  el('div', { class: `letter${hero ? ' letter--hero' : ''}` },
    hero,
    el('p', { class: 'letter__text', text: p.message }),
    p.from && el('p', { class: 'letter__from', text: p.from }));

const title = (text) => el('h1', { class: 'card__title', text });
const hint = (text) => el('p', { class: 'card__hint', text });
const guide = (hero, text) => el('div', { class: 'guide' }, hero, el('p', { class: 'guide__bubble', text }));

const SCENES = { months, birthday, love, newyear, thanks, flowers, sorry, miss, getwell, success, wedding, easter };

/* ---------- Разом: сердечка на нитках, під кожним момент ---------- */
function months(ctx) {
  const { p, t, inner, art, body, options, reveal, root, write } = ctx;
  const total = heartsFor(p.count);
  const opened = new Set();
  // Моменти каже персонаж, якщо він стоїть поруч
  const speech = ctx.beside ? ctx.hint(t.hintHearts) : el('p', { class: 'moment', text: t.hintHearts });
  const panel = speech.querySelector('.guide__bubble') ?? speech;
  const next = el('button', { class: 'card-btn', type: 'button', text: t.readLetter, hidden: true, onclick: () => reveal() });
  const levels = [34, 58, 18, 46];

  const open = (i) => {
    opened.add(i);
    buttons.forEach((b, k) => b.classList.toggle('is-current', k === i));
    buttons[i].classList.add('is-open');
    panel.textContent = p.moments[i] || t.moments[i];
    panel.classList.add('is-moment');
    write([panel]);
    if (opened.size === total) next.hidden = false;
  };
  const buttons = Array.from({ length: total }, (_, i) => {
    const button = el('button', { class: 'heart', type: 'button', 'aria-label': fill(t.heart, { n: i + 1 }), onclick: () => open(i) }, el('img', { src: spriteUrl('red_heart'), alt: '', width: 128, height: 128, draggable: 'false' }));
    button.style.setProperty('--x', `${((i + 0.5) / total) * 100}%`);
    button.style.setProperty('--y', `${total === 1 ? 40 : levels[i % levels.length]}%`);
    button.style.setProperty('--delay', `${i * -0.45}s`);
    return button;
  });

  const heading = title(togetherText(p.lang, p.unit, p.count));
  heading.setAttribute('aria-label', `${p.count} ${heading.textContent}`);
  root.dataset.digits = String(p.count).length;
  art.append(el('span', { class: 'moon-number', 'aria-hidden': 'true', text: String(p.count) }));
  inner.prepend(el('div', { class: 'hearts' }, ...buttons));
  inner.append(art, heading, body);
  body.append(speech, next);
  if (Number.isInteger(options.openMoment) && options.openMoment < total) open(options.openMoment);
}

/* ---------- День народження: свічок стільки, скільки років ---------- */
function birthday(ctx) {
  const { p, t, inner, art, body, cleanups } = ctx;
  const drawing = art.querySelector('svg');
  const candles = [...art.querySelectorAll('.candle')];
  const flames = flameSpots(candles.length);
  const lit = new Set(candles.keys());

  const blow = (list) => {
    for (const i of list) if (lit.delete(i)) candles[i].classList.add('is-out');
    if (lit.size || ctx.blown) return;
    ctx.blown = true;
    const timer = setTimeout(() => ctx.reveal(), 700);
    cleanups.push(() => clearTimeout(timer));
  };
  // Палець гасить усі вогники поруч із собою: по торту можна просто провести
  let last = null;
  const breath = (e) => {
    const box = drawing.getScreenCTM();
    const to = [(e.clientX - box.e) / box.a, (e.clientY - box.f) / box.d];
    const from = last ?? to;
    last = to;
    // Швидкий мах браузер складає в кілька точок, тому рахуємо відстань до всього відрізка
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const long = dx * dx + dy * dy || 1;
    blow([...lit].filter((i) => {
      const [fx, fy] = flames[i];
      const k = Math.max(0, Math.min(1, ((fx - from[0]) * dx + (fy - from[1]) * dy) / long));
      return Math.hypot(fx - from[0] - k * dx, (fy - from[1] - k * dy) * 0.7) < 22;
    }));
  };
  const button = el('button', { class: 'blow-btn', type: 'button', 'aria-label': t.blow });
  button.addEventListener('pointerdown', (e) => { button.setPointerCapture(e.pointerId); last = null; breath(e); });
  button.addEventListener('pointermove', (e) => { if (e.buttons) breath(e); });
  button.addEventListener('click', (e) => { if (e.detail === 0) blow([...lit].slice(0, Math.ceil(candles.length / 5))); }); // клавіатура
  ctx.onFinal = () => { candles.forEach((c) => c.classList.add('is-out')); button.remove(); };

  if (p.age > 0) art.append(el('span', { class: 'cake-age', text: String(p.age) }));
  art.append(button);
  inner.append(title(p.title), art, body);
  body.append(ctx.hint(t.hintCandles));
}

/* ---------- Побачення: «Ні» тікає, а потім його забирає гуска ---------- */
function love(ctx) {
  const { p, t, inner, art, body, root, reveal, cleanups } = ctx;
  let dodges = 0;
  let x = 0;
  let y = 0;
  const yes = el('button', { class: 'card-btn', type: 'button', text: p.yes, onclick: () => reveal() });
  const no = el('button', { class: 'card-btn card-btn--quiet', type: 'button', text: p.no });
  const speech = ctx.beside ? ctx.hint(t.hintLove) : hint('');
  const note = speech.querySelector('.guide__bubble') ?? speech;

  const overlaps = (a, b, gap) =>
    a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;

  const dodge = () => {
    if (no.classList.contains('is-stolen')) return;
    dodges += 1;
    const card = root.getBoundingClientRect();
    const own = no.getBoundingClientRect();
    if (dodges > 5) {
      const goose = art.getBoundingClientRect();
      x += goose.left + goose.width / 2 - Math.min(goose.width, goose.height * 360 / 330) * 0.35 - (own.left + own.width / 2);
      y += goose.top + goose.height * 0.22 - (own.top + own.height / 2);
      no.classList.add('is-stolen');
      root.classList.add('goose-hop');
      const timer = setTimeout(() => { no.hidden = true; note.textContent = ctx.inScene ? t.heroTook : t.gooseTook; yes.focus(); }, 650);
      cleanups.push(() => clearTimeout(timer));
    } else {
      const home = { left: own.left - x, top: own.top - y };
      const avoid = yes.getBoundingClientRect();
      for (let i = 0; i < 24; i++) {
        const left = card.left + 14 + Math.random() * Math.max(0, card.width - own.width - 28);
        const top = card.top + card.height * 0.3 + Math.random() * (card.height * 0.66 - own.height);
        const spot = { left, top, right: left + own.width, bottom: top + own.height };
        if (overlaps(spot, avoid, 12) || overlaps(spot, own, 24)) continue;
        x = left - home.left;
        y = top - home.top;
        break;
      }
    }
    no.style.setProperty('--dx', `${x}px`);
    no.style.setProperty('--dy', `${y}px`);
  };
  no.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') dodge(); });
  no.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { e.preventDefault(); dodge(); } });
  no.addEventListener('click', (e) => { if (e.detail === 0) dodge(); }); // клавіатура

  inner.append(title(p.title), art, body);
  const buttons = el('div', { class: 'choice' }, yes, no);
  body.append(...(ctx.beside ? [speech, buttons] : [buttons, speech]));
}

/* ---------- Новий рік: замерзле вікно, яке треба протерти ---------- */
function newyear(ctx) {
  const { p, t, inner, art, body, root, cleanups, options } = ctx;
  inner.append(title(p.title), art, body);
  body.append(ctx.letter()); // лист видно вже крізь протерте скло
  if (options.revealed) return;

  const canvas = el('canvas', { class: 'frost__glass' });
  const label = el('p', { class: 'frost__hint', text: t.hintFrost });
  const button = el('button', { class: 'card-btn frost__btn', type: 'button', text: t.wipe, onclick: () => ctx.reveal() });
  const frost = el('div', { class: 'frost' }, canvas, label, button);
  root.append(frost);

  const COLS = 12;
  const ROWS = 18;
  const wiped = new Set();
  const g = canvas.getContext('2d');
  let w = 0;
  let h = 0;

  const paint = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#d3e6f3';
    g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 34; i++) fern(random() * w, random() * h, random() * Math.PI * 2, 30 + random() * 70);
    wiped.clear();
  };
  const fern = (x, y, angle, size) => {
    g.strokeStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i < 6; i++) {
      const a = angle + (i * Math.PI) / 3;
      g.lineWidth = 2.2;
      line(x, y, a, size);
      g.lineWidth = 1.4;
      for (let k = 1; k < 5; k++) {
        const bx = x + (Math.cos(a) * size * k) / 5;
        const by = y + (Math.sin(a) * size * k) / 5;
        const len = size * 0.34 * (1 - k / 6);
        line(bx, by, a + 0.9, len);
        line(bx, by, a - 0.9, len);
      }
    }
  };
  const line = (x, y, a, len) => {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  };

  let last = null;
  const wipe = (e) => {
    const box = canvas.getBoundingClientRect();
    const point = { x: e.clientX - box.left, y: e.clientY - box.top };
    const from = last ?? point;
    const radius = Math.max(26, w * 0.09);
    g.globalCompositeOperation = 'destination-out';
    g.strokeStyle = '#000';
    g.lineWidth = radius * 2;
    g.beginPath();
    g.moveTo(from.x, from.y);
    g.lineTo(point.x + 0.01, point.y);
    g.stroke();
    const steps = Math.ceil(Math.hypot(point.x - from.x, point.y - from.y) / 12) + 1;
    for (let i = 0; i <= steps; i++) {
      const px = from.x + ((point.x - from.x) * i) / steps;
      const py = from.y + ((point.y - from.y) * i) / steps;
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          if (Math.hypot(((c + 0.5) * w) / COLS - px, ((r + 0.5) * h) / ROWS - py) < radius) wiped.add(c * ROWS + r);
        }
      }
    }
    last = point;
    frost.classList.add('is-touched');
    if (wiped.size > COLS * ROWS * 0.45) ctx.reveal();
  };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); last = null; wipe(e); });
  canvas.addEventListener('pointermove', (e) => { if (e.buttons) wipe(e); });
  canvas.addEventListener('pointerup', () => { last = null; });

  const resizer = new ResizeObserver(() => { if (canvas.clientWidth !== w || canvas.clientHeight !== h) paint(); });
  resizer.observe(canvas);
  cleanups.push(() => resizer.disconnect());
  paint();

  ctx.onFinal = () => {
    frost.classList.add('is-gone');
    const timer = setTimeout(() => { resizer.disconnect(); frost.remove(); }, 900);
    cleanups.push(() => clearTimeout(timer));
  };
}

/* ---------- Подяка: конверт із сургучем ---------- */
function thanks(ctx) {
  const { p, t, inner, art, body, cleanups, root } = ctx;
  const open = () => {
    if (root.classList.contains('is-opening')) return;
    root.classList.add('is-opening');
    const timer = setTimeout(() => ctx.reveal(), 1200);
    cleanups.push(() => clearTimeout(timer));
  };
  const button = el('button', { class: 'env-btn', type: 'button', 'aria-label': t.openEnvelope, onclick: open });
  ctx.onFinal = () => { root.classList.add('is-opening'); button.remove(); };
  art.append(button);
  inner.append(title(p.title), art, body);
  body.append(ctx.hint(t.hintEnvelope));
}

/* ---------- Квіти: отримувач сам переносить кожну у вазу ---------- */
function flowers(ctx) {
  const { p, t, inner, art, body, cleanups } = ctx;
  const drawing = art.querySelector('svg');
  const blooms = [...art.querySelectorAll('.bloom')];
  const spots = bouquetSpots(p.bouquet, p.vase);
  let left = blooms.length;

  blooms.forEach((bloom, i) => {
    for (const place of ['loose', 'vase']) {
      const [x, y, r] = spots[i][place];
      bloom.style.setProperty(`--to-${place}`, `translate(${x}px, ${y}px) rotate(${r}deg)`);
    }
    bloom.classList.add('is-loose');
  });

  const put = (i, byKeyboard) => {
    blooms[i].classList.remove('is-loose', 'is-held');
    buttons[i].remove();
    if (--left === 0) {
      const timer = setTimeout(() => ctx.reveal(), 1200);
      cleanups.push(() => clearTimeout(timer));
    } else if (byKeyboard) {
      buttons.find((b) => b.isConnected)?.focus({ preventScroll: true });
    }
  };

  const drag = (button, i) => {
    let from = null; // точка дотику і скільки пікселів в одиниці малюнка
    const offset = (e) => ({ x: (e.clientX - from.x) / from.unit, y: (e.clientY - from.y) / from.unit });
    const overVase = (e) => {
      const box = drawing.getScreenCTM();
      const finger = [(e.clientX - box.e) / box.a, (e.clientY - box.f) / box.d];
      const { x, y } = offset(e);
      const foot = [spots[i].loose[0] + x, spots[i].loose[1] + y];
      return [finger, foot].some(([px, py]) => px > 112 && px < 248 && py > 40 && py < 312);
    };
    const release = () => {
      from = null;
      art.classList.remove('is-over');
      button.style.translate = '';
      blooms[i].classList.remove('is-held');
    };
    button.addEventListener('pointerdown', (e) => {
      if (e.button || from) return;
      from = { x: e.clientX, y: e.clientY, unit: drawing.getScreenCTM().a, moved: false };
      button.setPointerCapture(e.pointerId);
      blooms[i].style.setProperty('--dx', '0px');
      blooms[i].style.setProperty('--dy', '0px');
      blooms[i].classList.add('is-held');
    });
    button.addEventListener('pointermove', (e) => {
      if (!from) return;
      const { x, y } = offset(e);
      if (Math.hypot(x, y) > 6) from.moved = true;
      blooms[i].style.setProperty('--dx', `${x}px`);
      blooms[i].style.setProperty('--dy', `${y}px`);
      button.style.translate = `${e.clientX - from.x}px ${e.clientY - from.y}px`;
      art.classList.toggle('is-over', from.moved && overVase(e));
    });
    button.addEventListener('pointerup', (e) => {
      if (!from) return;
      const done = !from.moved || overVase(e); // простий дотик теж ставить квітку у вазу
      release();
      if (done) put(i);
    });
    button.addEventListener('pointercancel', () => { if (from) release(); });
    button.addEventListener('click', (e) => { if (e.detail === 0) put(i, true); }); // клавіатура
  };

  const buttons = blooms.map((_, i) => {
    const { loose: [x, y], width, height } = spots[i];
    const button = el('button', { class: 'bloom-btn', type: 'button', 'aria-label': fill(t.flower, { n: i + 1 }) });
    button.style.setProperty('--fx', x / 360);
    button.style.setProperty('--fy', (y - height / 2) / 330);
    button.style.setProperty('--fw', Math.max(width, 44) / 360);
    button.style.setProperty('--fh', height / 330);
    drag(button, i);
    return button;
  });
  ctx.onFinal = () => { blooms.forEach((b) => b.classList.remove('is-loose', 'is-held')); buttons.forEach((b) => b.remove()); };

  art.append(...buttons);
  inner.append(title(p.title), art, body);
  body.append(ctx.hint(t.hintFlowers));
}

/** Два полотна: далекі краплі йдуть за котом, найближчі перед ним. */
function makeRain({ root, inner, art, cleanups }) {
  const [back, front] = ['back', 'front'].map((side) => el('canvas', { class: `card__rain card__rain--${side}`, 'aria-hidden': 'true' }));
  inner.before(back);
  inner.after(front);
  const box = (selector) => art.querySelector(selector)?.getBoundingClientRect();
  const rain = new Rain(back, front, () => {
    const card = root.getBoundingClientRect();
    const k = card.width ? root.clientWidth / card.width : 1; // картка може бути зменшена через transform
    const puddle = box('.puddle');
    const head = box('.has-hero .hero--scene') ? null : box('.cat-head');
    return {
      top: puddle ? (puddle.top - card.top) * k - 8 : root.clientHeight * 0.8,
      bottom: root.clientHeight,
      head: head?.width ? { x: (head.left - card.left + head.width * 0.44) * k, y: (head.top - card.top + head.height * 0.42) * k, rx: head.width * 0.24 * k, ry: head.height * 0.2 * k } : null,
    };
  });
  const watch = new ResizeObserver(() => rain.resize());
  watch.observe(art);
  cleanups.push(() => { rain.destroy(); watch.disconnect(); });
  return rain;
}

/* ---------- Вибачення: погладжений кіт проганяє дощ ---------- */
function sorry(ctx) {
  const { p, t, inner, art, body, root, cleanups } = ctx;
  const rain = makeRain(ctx);
  let calm = 0;
  let last = null;
  let heartAt = 0;
  const button = el('button', { class: 'pet-btn', type: 'button', 'aria-label': t.petCat });

  // Сердечко там, де гладять: одразу видно, що котик це відчуває
  const purr = ({ clientX, clientY }) => {
    heartAt = performance.now();
    const box = art.getBoundingClientRect();
    const heart = el('img', { class: 'purr', src: spriteUrl('red_heart'), alt: '', width: 128, height: 128, draggable: 'false' });
    heart.style.left = `${clientX - box.left}px`;
    heart.style.top = `${clientY - box.top}px`;
    art.append(heart);
    const timer = setTimeout(() => heart.remove(), 900);
    cleanups.push(() => clearTimeout(timer));
  };
  const pet = (amount, point) => {
    if (calm >= 1) return;
    calm = Math.min(1, calm + amount);
    root.style.setProperty('--calm', calm);
    rain.calm(calm);
    root.classList.add('is-petted');
    if (point && performance.now() - heartAt > 220) purr(point);
    if (calm >= 1) ctx.reveal();
  };
  // Рахуємо і від точки дотику, і до точки відпускання: швидкий помах браузер складає в одну подію
  const stroke = (e) => {
    if (last) pet(Math.hypot(e.clientX - last.x, e.clientY - last.y) / (button.clientWidth * 4), e);
    last = { x: e.clientX, y: e.clientY };
  };
  button.addEventListener('pointerdown', stroke);
  button.addEventListener('pointermove', stroke);
  button.addEventListener('pointerup', (e) => { stroke(e); last = null; });
  button.addEventListener('pointerleave', () => { last = null; });
  button.addEventListener('pointercancel', () => { last = null; });
  button.addEventListener('click', (e) => pet(0.25, e.detail ? e : null));
  ctx.onFinal = () => { root.style.setProperty('--calm', 1); rain.calm(1); button.remove(); };

  // Кіт дивиться туди, де палець чи курсор
  root.addEventListener('pointermove', (e) => {
    const box = root.getBoundingClientRect();
    const at = (v) => Math.max(-1, Math.min(1, v * 2 - 1)).toFixed(2);
    root.style.setProperty('--look-x', at((e.clientX - box.left) / box.width));
    root.style.setProperty('--look-y', at((e.clientY - box.top) / box.height));
  });

  art.append(button);
  inner.append(title(p.title), art, body);
  body.append(ctx.hint(ctx.inScene ? t.hintPetHero : t.hintPet));
}

/* ---------- Сумую: корок треба витягнути, і лист виходить із пляшки ---------- */
function miss(ctx) {
  const { p, t, inner, art, body, cleanups, root } = ctx;
  let pull = 0;
  let from = null;
  const open = () => {
    if (root.classList.contains('is-opening')) return;
    root.classList.remove('is-pulling');
    root.classList.add('is-opening');
    const timer = setTimeout(() => ctx.reveal(), 1300);
    cleanups.push(() => clearTimeout(timer));
  };
  const set = (value) => {
    pull = Math.max(0, Math.min(1, value));
    root.style.setProperty('--pull', pull);
    if (pull === 1) open();
  };
  const button = el('button', { class: 'cork-btn', type: 'button', 'aria-label': t.openBottle });
  button.addEventListener('pointerdown', (e) => {
    if (e.button || from) return;
    from = { y: e.clientY, pull, moved: false };
    button.setPointerCapture(e.pointerId);
  });
  button.addEventListener('pointermove', (e) => {
    if (!from) return;
    const way = from.y - e.clientY;
    if (Math.abs(way) > 6 && !from.moved) { from.moved = true; root.classList.add('is-pulling'); }
    if (from.moved) set(from.pull + way / (art.clientHeight * 0.3));
  });
  const release = () => {
    if (!from) return;
    const { moved } = from;
    from = null;
    root.classList.remove('is-pulling');
    // Дотик теж рухає корок: по трохи, щоб було видно, що він піддається
    if (!moved) set(pull + 0.34);
    else if (pull < 1) set(pull > 0.6 ? 1 : pull * 0.5);
  };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', () => { from = null; root.classList.remove('is-pulling'); });
  button.addEventListener('click', (e) => { if (e.detail === 0) open(); }); // клавіатура
  ctx.onFinal = () => { root.classList.add('is-opening'); button.remove(); };
  art.append(button);
  inner.append(title(p.title), art, body);
  body.append(ctx.hint(t.hintBottle));
}

/** Річ на малюнку, яку тягнуть до цілі. Простий дотик і клавіатура теж спрацьовують. target і at у координатах малюнка 360 x 330. */
function carry({ art }, { thing, at: [x, y], size: [w, h], target: [tx, ty], reach, label, drop }) {
  const drawing = art.querySelector('svg');
  const button = el('button', { class: 'bloom-btn', type: 'button', 'aria-label': label });
  for (const [name, value] of Object.entries({ fx: x / 360, fy: y / 330, fw: w / 360, fh: h / 330 })) button.style.setProperty(`--${name}`, value);
  let from = null;
  const shift = (e) => [(e.clientX - from.x) / from.unit, (e.clientY - from.y) / from.unit];
  const move = (dx, dy) => { thing.style.setProperty('--dx', `${dx}px`); thing.style.setProperty('--dy', `${dy}px`); };
  const release = () => { from = null; thing.classList.remove('is-held'); button.style.translate = ''; };
  const finish = () => { button.remove(); drop(); };
  button.addEventListener('pointerdown', (e) => {
    if (e.button || from) return;
    from = { x: e.clientX, y: e.clientY, unit: drawing.getScreenCTM().a, moved: false };
    button.setPointerCapture(e.pointerId);
    thing.classList.add('is-held');
  });
  button.addEventListener('pointermove', (e) => {
    if (!from) return;
    const [dx, dy] = shift(e);
    if (Math.hypot(dx, dy) > 6) from.moved = true;
    move(dx, dy);
    button.style.translate = `${e.clientX - from.x}px ${e.clientY - from.y}px`;
  });
  button.addEventListener('pointerup', (e) => {
    if (!from) return;
    const [dx, dy] = shift(e);
    const done = !from.moved || Math.hypot(x + dx - tx, y + dy - ty) < reach;
    release();
    if (done) finish(); else move(0, 0);
  });
  button.addEventListener('pointercancel', () => { if (from) { release(); move(0, 0); } });
  button.addEventListener('click', (e) => { if (e.detail === 0) finish(); });
  art.append(button);
  return button;
}

/* ---------- Одужуй: лимон, малина й мед перетворюють чай на ліки ---------- */
function getwell(ctx) {
  const { p, t, inner, art, body, cleanups } = ctx;
  const add = (id) => art.querySelectorAll(`.treat--${id}, .brew--${id}`).forEach((node) => node.classList.add('is-in'));
  const left = new Set(TREATS.map(({ id }) => id));
  const buttons = TREATS.map(({ id, x, y }) => carry(ctx, {
    thing: art.querySelector(`.treat.treat--${id}`), at: [x, y], size: [92, 88], target: [184, 130], reach: 90, label: t[`treat_${id}`],
    drop() {
      add(id);
      left.delete(id);
      if (left.size) return;
      const timer = setTimeout(() => ctx.reveal(), 1100);
      cleanups.push(() => clearTimeout(timer));
    },
  }));
  ctx.onFinal = () => { TREATS.forEach(({ id }) => add(id)); buttons.forEach((b) => b.remove()); };
  inner.append(title(p.title), art, body);
  body.append(ctx.hint(t.hintTea));
}

/* ---------- Успіх: ключ відмикає скриню ---------- */
function success(ctx) {
  const { p, t, inner, art, body, cleanups, root } = ctx;
  const { frames, key, lock } = CHEST;
  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  cleanups.push(() => timers.forEach(clearTimeout));
  root.dataset.lid = 0;
  const button = carry(ctx, {
    thing: art.querySelector('.chest-key'), at: key, size: [64, 156], target: lock, reach: 85, label: t.useKey,
    drop() {
      root.classList.add('is-unlocking');
      for (let i = 1; i < frames; i += 1) later(800 + i * 130, () => { root.dataset.lid = i; });
      later(800 + frames * 130 + 450, () => ctx.reveal());
    },
  });
  ctx.onFinal = () => { root.classList.add('is-unlocking'); root.dataset.lid = frames - 1; button.remove(); };
  inner.append(title(p.title), art, body);
  body.append(ctx.hint(t.hintKey));
}

/* ---------- Весілля: дві обручки з'єднуються в одну пару ---------- */
function wedding(ctx) {
  const { p, t, inner, art, body, cleanups, root } = ctx;
  const join = () => {
    root.classList.add('is-joined');
    buttons.forEach((b) => b.remove());
  };
  const drop = () => {
    join();
    const timer = setTimeout(() => ctx.reveal(), 1500);
    cleanups.push(() => clearTimeout(timer));
  };
  const buttons = [['a', 'b'], ['b', 'a']].map(([id, other]) => carry(ctx, {
    thing: art.querySelector(`.ring--${id}`), at: RINGS[id], size: [108, 116], target: RINGS[other], reach: 78, label: t.joinRings, drop,
  }));
  ctx.onFinal = join;
  inner.append(title(p.title), art, body);
  body.append(ctx.hint(t.hintRings));
}

/* ---------- Великдень: цокання писанками ---------- */
let lastBroken = 'right'; // збережена картинка покаже ту саму писанку, що розбилася в грі
function easter(ctx) {
  const { p, t, inner, art, body, cleanups } = ctx;
  const { left, right, knocks, shards } = EGGS;
  const drawing = art.querySelector('svg');
  const eggs = { left: art.querySelector('.egg--left'), right: art.querySelector('.egg--right') };
  const mine = eggs.left;
  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  cleanups.push(() => timers.forEach(clearTimeout));
  const gap = right[0] - left[0];
  const touch = gap - 104; // на стільки посунути ліву, щоб вони торкнулися
  const loser = Math.random() < 0.5 ? 'left' : 'right'; // як у житті: наперед не вгадаєш
  let hits = 0;
  let from = null;
  let ready = true; // наступний удар рахується, лише коли писанку відвели назад

  const move = (x, y) => { mine.style.setProperty('--dx', `${x}px`); mine.style.setProperty('--dy', `${y}px`); };
  // Уламки летять із місця удару
  for (const [side, spots] of Object.entries(shards)) {
    art.querySelectorAll(`.shards--${side} .shard`).forEach((shard, i) => {
      shard.style.setProperty('--fx', `${(left[0] + right[0]) / 2 + touch / 2 - spots[i][0]}px`);
      shard.style.setProperty('--fy', `${right[1] - 8 - spots[i][1]}px`);
    });
  }
  const crack = (side, stage) => {
    eggs[side].dataset.crack = stage;
    if (stage === knocks) art.querySelector(`.shards--${side}`).classList.add('is-out');
  };
  const knock = () => {
    if (hits >= knocks) return;
    hits += 1;
    lastBroken = loser;
    crack(loser, hits);
    for (const egg of Object.values(eggs)) {
      egg.classList.remove('is-hit');
      void egg.getBoundingClientRect(); // перезапуск анімації удару
      egg.classList.add('is-hit');
    }
    const word = el('span', { class: 'knock', text: t.knock, 'aria-hidden': 'true' });
    art.append(word);
    later(800, () => word.remove());
    if (hits === knocks) later(1700, () => ctx.reveal());
  };
  const lunge = () => {
    if (!ready || hits >= knocks) return;
    ready = false;
    move(touch, -6);
    later(190, () => { knock(); move(0, 0); });
    later(480, () => { ready = true; });
  };

  const button = el('button', { class: 'bloom-btn', type: 'button', 'aria-label': t.knockEgg });
  for (const [name, value] of Object.entries({ fx: left[0] / 360, fy: left[1] / 330, fw: 120 / 360, fh: 124 / 330 })) button.style.setProperty(`--${name}`, value);
  const release = () => { from = null; mine.classList.remove('is-held'); button.style.translate = ''; move(0, 0); ready = true; };
  button.addEventListener('pointerdown', (e) => {
    if (e.button || from || !ready) return;
    from = { x: e.clientX, y: e.clientY, unit: drawing.getScreenCTM().a, moved: false };
    button.setPointerCapture(e.pointerId);
  });
  button.addEventListener('pointermove', (e) => {
    if (!from) return;
    const [dx, dy] = [(e.clientX - from.x) / from.unit, (e.clientY - from.y) / from.unit];
    if (!from.moved && Math.hypot(dx, dy) > 6) { from.moved = true; mine.classList.add('is-held'); }
    if (!from.moved) return;
    const near = Math.abs(dy) < 80;
    const x = near ? Math.min(dx, touch) : dx; // крізь другу писанку не пройти
    move(x, dy);
    button.style.translate = `${e.clientX - from.x}px ${e.clientY - from.y}px`;
    if (ready && near && dx >= touch) { ready = false; knock(); } else if (!ready && dx < touch - 22) ready = true;
  });
  button.addEventListener('pointerup', () => { if (!from) return; const { moved } = from; release(); if (!moved) lunge(); });
  button.addEventListener('pointercancel', () => { if (from) release(); });
  button.addEventListener('click', (e) => { if (e.detail === 0) lunge(); });
  ctx.onFinal = () => { crack(hits ? loser : lastBroken, knocks); move(0, 0); mine.classList.remove('is-held'); button.remove(); };
  art.append(button);
  inner.append(title(p.title), art, body);
  body.append(ctx.hint(t.hintEgg));
}
