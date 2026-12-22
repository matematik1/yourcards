// Ілюстрації пресетів. Кожна функція повертає SVG-рядок без користувацьких даних:
// усе, що ввела людина, додається окремо через textContent (див. src/card.js).
// Кольори приходять із CSS-змінних теми через класи f-* (заливка) та s-* (контур).

import { BULBS, STAR, VESSEL_BOX } from './scene-data.js';

const HEART = 'M0 -9 C-6 -21 -25 -18 -25 -2 C-25 12 -8 20 0 29 C8 20 25 12 25 -2 C25 -18 6 -21 0 -9 Z';
const range = (n) => Array.from({ length: n }, (_, i) => i);

let uid = 0; // градієнти й обрізки мають власні id, бо на сторінці буває кілька малюнків
const scene = (id) => new URL(`./scenes/${id}.webp`, import.meta.url).href;
const picture = (href, x, y, w, h, extra = '') => `<image href="${href}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"${extra}/>`;
/** Тло листівки: 3D-сцена або фото під кольори теми. */
export const backdropUrl = (templateId, theme) => scene(templateId === 'sorry' ? 'bg-clouds' : `bg-${theme}`);

export const heartArt = () =>
  `<svg viewBox="-28 -24 56 56" aria-hidden="true"><path class="heart-shape" d="${HEART}"/><path class="heart-shine" d="M-16 -5 C-16 -10 -12 -13 -8 -12"/></svg>`;

const cat = (flip) => `
  <g ${flip ? 'transform="translate(360 0) scale(-1 1)"' : ''}>
    <path class="s-dark" stroke-width="12" d="M150 292 C116 304 126 340 178 366"/>
    <path class="f-dark" d="M106 304 C100 258 116 226 142 226 C168 226 182 258 176 304 Z"/>
    <g transform="rotate(7 146 230)">
      <ellipse class="f-dark" cx="146" cy="206" rx="29" ry="25"/>
      <path class="f-dark" d="M119 202 L117 168 L142 184 Z M173 202 L175 168 L150 184 Z"/>
    </g>
  </g>`;

const CRATERS = [[82, 200, 17], [282, 226, 22], [258, 148, 10], [96, 262, 9], [148, 108, 12], [226, 318, 12], [66, 150, 7], [300, 176, 7]];
export const monthsArt = () => {
  const id = `m${uid++}`;
  return `
<svg viewBox="0 0 360 390" aria-hidden="true">
  <defs>
    <radialGradient id="${id}g"><stop offset=".6" class="moon-glow" stop-opacity=".5"/><stop offset="1" class="moon-glow" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}s" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#5a2a10" stop-opacity=".42"/></radialGradient>
    <linearGradient id="${id}c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a2a10" stop-opacity=".34"/><stop offset="1" stop-color="#5a2a10" stop-opacity=".06"/></linearGradient>
  </defs>
  <circle cx="180" cy="215" r="230" fill="url(#${id}g)"/>
  <circle class="f-moon" cx="180" cy="215" r="152"/>
  ${CRATERS.map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q}" fill="url(#${id}c)"/><path d="M${x + q * 0.5} ${y + q * 0.87} A${q} ${q} 0 0 0 ${x + q} ${y - q * 0.1}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>`).join('')}
  <circle cx="180" cy="215" r="152" fill="url(#${id}s)"/>
  <path class="s-dark" stroke-width="9" d="M-10 312 C80 296 270 296 370 308"/>
  <path class="s-dark" stroke-width="4" d="M40 304 C34 290 26 284 14 280 M318 303 C326 288 336 284 348 282"/>
  <path class="f-accent" d="M14 280 c-9 -2 -13 -9 -11 -16 c8 0 13 7 11 16 M348 282 c9 -2 13 -9 11 -16 c-8 0 -13 7 -11 16 M30 288 c-2 -9 3 -15 10 -16 c3 8 -1 14 -10 16"/>
  <g class="cats">${cat(false)}${cat(true)}</g>
</svg>`;
};

/* День народження: верх торта це еліпс, свічки стоять на ньому колами. */
const CAKE = { x: 180, y: 88, r: 78, flat: 0.407 };
export const DEFAULT_CANDLES = 5;
export const candlesFor = (age) => age || DEFAULT_CANDLES;
/** Місце кожної свічки [x, y] від задніх до передніх та їхній масштаб. */
export function candleSpots(n) {
  const size = n <= 8 ? 1 : n <= 20 ? 0.84 : n <= 45 ? 0.68 : n <= 80 ? 0.54 : 0.45;
  const gap = 21 * size;
  const spots = [];
  if (n <= 8) {
    const ring = n === 1 ? 0 : 54;
    // Перша свічка спереду ліворуч, тому жодні дві не затуляють одна одну
    for (let i = 0; i < n; i++) spots.push([ring, (i / n) * 2 * Math.PI + (n % 2 ? Math.PI / 2 : Math.PI / n)]);
  } else {
    for (let left = n, ring = CAKE.r; left > 0; ring -= gap) {
      const here = Math.min(left, Math.max(1, Math.floor((2 * Math.PI * Math.max(ring, 0)) / gap)));
      for (let i = 0; i < here; i++) spots.push([Math.max(ring, 0), (i / here) * 2 * Math.PI + ring]);
      left -= here;
    }
  }
  return { size, spots: spots.map(([ring, a]) => [CAKE.x + ring * Math.cos(a), CAKE.y + ring * CAKE.flat * Math.sin(a)]).sort((a, b) => a[1] - b[1]) };
}
const FLAME = 58; // висота вогника над основою свічки
export const flameSpots = (n) => {
  const { size, spots } = candleSpots(n);
  return spots.map(([x, y]) => [x, y - FLAME * size]);
};

export const birthdayArt = ({ age = 0, theme = 'lemon' } = {}) => {
  const { size, spots } = candleSpots(candlesFor(age));
  const id = `f${uid++}`;
  return `
<svg viewBox="0 -34 360 344" aria-hidden="true">
  <defs><radialGradient id="${id}"><stop offset="0" stop-color="#ffd76a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb52e" stop-opacity="0"/></radialGradient></defs>
  <ellipse class="soft-shadow" cx="180" cy="286" rx="172" ry="22"/>
  ${picture(scene(`cake-${theme}`), 0, 0, 360, 310)}
  ${spots.map(([x, y], i) => `
  <g class="candle" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${size})">
    ${picture(scene(`candle-${i % 3}`), -4.2, -51, 8.4, 53, ' preserveAspectRatio="none"')}
    <g class="flame"><circle cy="-58" r="19" fill="url(#${id})"/><path fill="#ff9d2e" d="M0 -73 C8 -63 7 -51 0 -51 C-7 -51 -8 -63 0 -73 Z"/><path fill="#fff3c2" d="M0 -64 C4 -58 3.6 -52.5 0 -52.5 C-3.6 -52.5 -4 -58 0 -64 Z"/></g>
    <path class="smoke" d="M0 -54 c-6 -7 6 -11 0 -19 c-5 -7 4 -10 1 -17"/>
  </g>`).join('')}
</svg>`;
};

export const loveArt = () => `
<svg viewBox="0 0 360 330" aria-hidden="true">
  <ellipse class="soft-shadow" cx="186" cy="312" rx="112" ry="11"/>
  <g class="goose">
    <g class="eye-open">${picture(scene('goose-open'), 0, 0, 360, 320)}</g>
    <g class="eye-happy">${picture(scene('goose-happy'), 0, 0, 360, 320)}</g>
    <g class="goose-heart"><path d="M52 66 V104" fill="none" stroke="#8a5a3a" stroke-width="1.6"/>${picture(new URL('./emoji/red_heart.webp', import.meta.url).href, 21, 94, 62, 62)}</g>
  </g>
</svg>`;

/** Лампочки гірлянди: до малюнка ялинки додаємо сяйво, яке блимає трьома групами. */
export const newyearArt = () => {
  const id = `t${uid++}`;
  const colors = ['#ff5a5a', '#ffd257', '#7fd8ff'];
  return `
<svg viewBox="0 -8 360 344" aria-hidden="true">
  <defs>${colors.map((c, i) => `<radialGradient id="${id}${i}"><stop offset="0" stop-color="#fff"/><stop offset=".22" stop-color="${c}"/><stop offset=".45" stop-color="${c}" stop-opacity=".42"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>
  <circle class="star-glow" cx="${STAR[0]}" cy="${STAR[1]}" r="46" fill="url(#${id}1)" opacity=".55"/>
  ${picture(scene('tree'), 0, 0, 360, 330)}
  ${colors.map((_, k) => `<g class="bulb bulb-${k}">${BULBS.filter((b) => b[2] === k).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10.5" fill="url(#${id}${k})"/>`).join('')}</g>`).join('')}
</svg>`;
};

/* За конвертом стоять ті самі квіти з фото, що й у букетах: [квітка, x, нахил, довжина стебла, масштаб]. */
const MEADOW = [
  ['cornflower', 66, -16, 150, 0.95], ['daylily', 112, -10, 158, 1.05], ['chamomile', 152, -4, 150, 0.95], ['poppy', 206, 4, 168, 1.05], ['cornflower', 256, 12, 152, 0.95], ['chamomile', 300, 18, 140, 1],
  ['poppy', 84, -12, 112, 0.95], ['chamomile', 124, -6, 104, 0.85], ['cornflower', 176, 1, 112, 0.9], ['chamomile', 236, 8, 106, 0.85], ['poppy', 284, 13, 108, 0.92],
];
/* Конверт із шарів 3D-рендеру в одному кадрі 360 x 360. Листок лежить між задньою стінкою й кишенею,
   тому закритий конверт ховає його повністю. Тіні вже є в самих шарах. */
const ENVELOPES = ['meadow', 'poppy', 'cornflower'];
export const thanksArt = ({ theme } = {}) => {
  const layer = (part) => `<g class="env-${part}">${picture(scene(`env-${ENVELOPES.includes(theme) ? theme : ENVELOPES[0]}-${part}`), 0, 45, 360, 360)}</g>`;
  return `
<svg viewBox="0 0 360 320" aria-hidden="true">
  <g class="flowers-back">${MEADOW.map(([flower, x, r, length, k]) => `<g transform="translate(${x} 262) rotate(${r})"><g class="flower">${bloom(flower, length, k)}</g></g>`).join('')}</g>
  <ellipse class="soft-shadow" cx="180" cy="297" rx="142" ry="13"/>
  ${['open', 'back', 'letter', 'front', 'flap', 'seal'].map(layer).join('')}
</svg>`;
};

/* Букет складено з вирізаних фото (assets/flowers). Квітка стоїть основою стебла в точці (0, 0),
   голівка лежить на кінці стебла. Для кожного фото: ширина, висота, де знизу по ширині стебло,
   на скільки воно заходить під голівку. */
const photo = (id) => new URL(`./flowers/${id}.webp`, import.meta.url).href;
const HEADS = {
  tulip: [33, 46.9, 0.5], blush: [33, 38.5, 0.48], rose: [46, 49.3, 0.45, 6], peony: [60, 54.7, 0.5], sunflower: [66, 63.8, 0.5],
  chamomile: [46, 46, 0.5, 8], cornflower: [52, 36.4, 0.47], poppy: [52, 55.1, 0.53, 9], daylily: [62, 46.4, 0.507], gerbera: [54, 54.6, 0.51], aster: [62, 52.8, 0.5],
};
const image = (id, x, y, w, h, extra = '') => picture(photo(id), x, y, w, h, extra);
/* Стебло з листям у кожної квітки своє: малюнок 78 x 146, унизу лишається голе стебло. */
const STEM = { w: 78, h: 146, top: 3, bottom: 143 };
const stalk = (id, length) => {
  const ky = length / (STEM.bottom - STEM.top);
  const kx = Math.max(0.62, Math.min(1, ky * 1.05));
  return picture(scene(`stem-${id}`), (-STEM.w / 2) * kx, -STEM.bottom * ky, STEM.w * kx, STEM.h * ky, ' preserveAspectRatio="none"');
};
const bloom = (id, length, scale) => {
  const [w, h, join, under = 4] = HEADS[id].map((v, i) => (i === 2 ? v : v * scale));
  return stalk(id, length + under) + image(id, -w * join, -length - h + 5, w, h);
};
export const flowerArt = (id) => `<svg viewBox="-40 -152 80 156" aria-hidden="true">${bloom(id, 86, 1)}</svg>`;

/* Вази й обгортки з 3D. rim: висота горла, half: половина його ширини. Стебла не виходять за ці межі:
   спершу лягає задня стінка, тоді квіти, а зверху передня. */
const vessel = (id, rim, half) => {
  const { front, back } = VESSEL_BOX[id];
  return { rim, half, back: picture(scene(`${id}-back`), ...back), front: picture(scene(`${id}-front`), ...front) };
};
export const VESSELS = {
  classic: () => vessel('classic', 193, 26), jug: () => vessel('jug', 191, 29), basket: () => vessel('basket', 214, 48),
  box: () => vessel('box', 225, 46), kraft: () => vessel('kraft', 200, 42), tissue: () => vessel('tissue', 200, 42),
};

/* Зелень стоїть у вазі від початку, квіти лягають поверх: [фото, ширина, висота, де стебло, нахил, масштаб, віддзеркалити]. */
const LEAVES = [['twig', 59, 104, 0.78, -44, 1.04], ['twig', 59, 104, 0.78, 45, 1.04, true], ['sprig', 52, 92, 0.55, -53, 0.86], ['sprig', 52, 92, 0.55, 54, 0.86, true], ['sprig', 52, 92, 0.55, -20, 1.2], ['sprig', 52, 92, 0.55, 21, 1.2, true], ['twig', 59, 104, 0.78, 2, 1.18]];
const FILLERS = [['yarrow', 103, 84, 0.61, 4, 1.5], ['elder', 95, 100, 0.52, -30, 1.32], ['elder', 95, 100, 0.52, 32, 1.3, true]];
const GREENS = { lush: [...LEAVES, ...FILLERS], leaves: LEAVES, none: [] };

const DEEP = 16; // на скільки стебло заходить за край вази
/** Стебло з нахилом angle перетинає край вази в межах горла. */
const standing = ({ rim, half }, angle) => {
  const a = (angle * Math.PI) / 180;
  const cross = Math.max(-1, Math.min(1, Math.sin(a) / Math.sin(1))) * half * 0.74;
  return [180 + cross - DEEP * Math.sin(a), rim + DEEP * Math.cos(a), angle];
};
// Листя нижче краю вази обрізаємо, щоб воно не звисало з боків
const greenery = (kind, vessel, size) => {
  const id = `g${uid++}`;
  return `<clipPath id="${id}"><path d="M-100 -300 H460 V${vessel.rim + 2} H-100 Z"/></clipPath><g clip-path="url(#${id})">${GREENS[kind].map(([photoId, w, h, join, angle, scale, flip]) => {
  const [x, y] = standing(vessel, angle);
  const k = scale * size;
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle}) scale(${flip ? -k : k} ${k})">${image(photoId, -w * join, -h, w, h)}</g>`;
  }).join('')}</g>`;
};

/* Ряди букета від заднього до переднього: [скільки квіток, відстань голівки від горла, нахил крайніх]. */
const ROWS = {
  1: [[1, 84, 0]], 3: [[1, 108, 0], [2, 62, 36]], 5: [[2, 112, 22], [3, 60, 50]], 7: [[2, 124, 17], [3, 88, 48], [2, 47, 34]],
  9: [[3, 128, 31], [4, 88, 54], [2, 46, 28]], 11: [[3, 134, 28], [4, 98, 52], [4, 54, 54]],
};
const SCALE = { 1: 1.5, 3: 1.36, 5: 1.24, 7: 1.14, 9: 1.04, 11: 1 };

/** Місце кожної квітки: loose (стоїть поруч), vase (у букеті) як [x, y, нахил], довжина стебла й масштаб голівки. */
export function bouquetSpots(bouquet, vase = 'classic') {
  const n = bouquet.length;
  const size = Math.max(1, n % 2 ? n : n + 1);
  const vessel = VESSELS[vase]();
  const places = ROWS[size].flatMap(([count, away, spread]) => range(count).map((i) => [away, count === 1 ? 0 : -spread + (2 * spread * i) / (count - 1)]));
  return bouquet.map((id, i) => {
    const [away, angle] = places[i];
    const scale = SCALE[size];
    const head = HEADS[id][1] * scale;
    const length = Math.max(DEEP + 8, away - head / 2 + DEEP);
    // Останні шість стоять спереду по три з боків від вази, решта позаду них
    const front = i - Math.max(0, n - 6);
    const slot = front >= 0 ? front : i;
    const side = slot % 2 ? -1 : 1;
    const [wide, , join] = HEADS[id];
    // Широка квітка стає трохи далі від краю, щоб її не обрізало
    const x = Math.max(32 + (slot >> 1) * 40 + (front >= 0 ? 0 : 18), wide * scale * (side > 0 ? join : 1 - join) + 4);
    const loose = [side > 0 ? x : 360 - x, front >= 0 ? 298 + (slot >> 1) * 10 : 270 + (slot >> 1) * 4, side * (slot % 3 === 0 ? -6 : 4)];
    return { loose, vase: standing(vessel, angle), length, scale, width: HEADS[id][0] * scale, height: length + head };
  });
}

const DEFAULT_BOUQUET = ['daylily', 'tulip', 'chamomile', 'blush', 'tulip'];
const arrangement = ({ bouquet = DEFAULT_BOUQUET, vase = 'classic', greens = 'lush' } = {}) => {
  const vessel = VESSELS[vase]();
  const spots = bouquetSpots(bouquet, vase);
  const size = bouquet.length <= 3 ? 0.9 : bouquet.length <= 5 ? 1 : 1.14;
  return `<ellipse class="soft-shadow" cx="186" cy="304" rx="66" ry="9"/>${vessel.back}${greenery(greens, vessel, size)}
  ${bouquet.map((id, i) => { const { vase: [x, y, r], length, scale } = spots[i]; return `<g class="bloom" transform="translate(${x} ${y}) rotate(${r})">${bloom(id, length, scale)}</g>`; }).join('')}
  <g class="vase">${vessel.front}</g>`;
};
export const bouquetArt = (payload) => `<svg viewBox="40 14 280 298" aria-hidden="true">${arrangement(payload)}</svg>`;

export const flowersArt = (payload) => `
<svg viewBox="0 0 360 330" aria-hidden="true">
  ${arrangement(payload)}
</svg>`;

const DROPS = [[62, 128], [96, 170], [40, 214], [84, 246], [128, 124], [250, 130], [286, 176], [318, 220], [268, 236], [322, 132], [28, 160], [226, 118]];

const RAINBOW = ['#ff8f8f', '#ffc27a', '#ffe98a', '#a8e6a1', '#8fd0ff', '#c3b1ff'];
/* Кіт складається з шарів одного 3D-рендеру: хвіст, тіло й голова з трьома виразами. */
const kitty = (id, extra = '') => picture(scene(`cat-${id}`), 62, 46, 254, 254, extra);
export const sorryArt = () => `
<svg viewBox="0 0 360 320" aria-hidden="true">
  <g class="rainbow">${RAINBOW.map((color, i) => `<circle cx="180" cy="230" r="${205 - i * 9}" fill="none" stroke="${color}" stroke-width="9.5"/>`).join('')}</g>
  <path class="f-ground" d="M-500 276 C-200 260 40 280 180 274 C320 266 560 284 860 270 V1200 H-500 Z"/>
  <g class="puddle"><ellipse cx="180" cy="297" rx="142" ry="17"/><ellipse class="puddle__shine" cx="112" cy="293" rx="40" ry="4"/><ellipse class="puddle__shine" cx="262" cy="302" rx="26" ry="3"/></g>
  <g class="sun">${picture(scene('sun'), 212, -14, 118, 118)}</g>
  <g class="cloud cloud--far">${picture(scene('cloud'), 214, 2, 128, 74)}</g>
  <g class="cloud">${picture(scene('cloud'), 40, -16, 206, 120)}</g>
  <g class="drops">${DROPS.map(([x, y]) => `<path class="drop" d="M${x} ${y} l-5 17"/>`).join('')}</g>
  <g class="kitty"><ellipse class="cat-shadow" cx="184" cy="291" rx="84" ry="9"/>
    <g class="tail">${kitty('tail')}</g><g class="cat-body">${kitty('body')}</g>
    <g class="cat-look"><g class="cat-head"><g class="face-sad">${kitty('sad')}</g><g class="face-blink">${kitty('blink')}</g><g class="face-happy">${kitty('happy')}</g></g></g>
  </g>
</svg>`;

/* Лист у пляшці: лист і корок лежать під склом, тому блищать крізь нього. На хвилях дно пляшки тане у воді. */
const SHORES = ['blaze', 'surf', 'mist'];
export const missArt = ({ theme } = {}) => {
  const shore = SHORES.includes(theme) ? theme : SHORES[0];
  const id = `sink${uid++}`;
  const layer = (part) => `<g class="bottle-${part}">${picture(scene(`bottle-${shore}-${part}`), 0, -7, 360, 360)}</g>`;
  const afloat = shore === 'blaze';
  return `
<svg viewBox="0 0 360 330" aria-hidden="true">
  ${afloat ? `<defs><linearGradient id="${id}f" gradientUnits="userSpaceOnUse" x1="0" y1="268" x2="0" y2="312"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="-160" width="360" height="500"><rect x="0" y="-160" width="360" height="500" fill="url(#${id}f)"/></mask></defs>` : '<ellipse class="soft-shadow" cx="186" cy="311" rx="84" ry="10"/>'}
  <g${afloat ? ` mask="url(#${id})"` : ''}><g class="bottle">${['roll', 'cork', 'glass'].map(layer).join('')}</g></g>
</svg>`;
};

/** Сяйво градієнтом: розмиття на збереженій картинці виглядало б кругом. */
const glow = (cls, x, y, r) => {
  const id = `glow${uid += 1}`;
  return `<defs><radialGradient id="${id}"><stop offset="0" stop-color="#ffe08a" stop-opacity=".95"/><stop offset=".5" stop-color="#ffe08a" stop-opacity=".45"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient></defs><circle class="${cls}" cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`;
};

/* Чай від застуди: лимон, малина й мед чекають біля чашки (.treat), а після дотику опиняються в чаї (.brew).
   x, y: де лежить частування. Куди воно падає, задає --tx, --ty в card.css: стилі в самому малюнку блокує CSP. Малюнки частувань 180 x 180, центр у точці (0, 0). */
export const TREATS = [
  { id: 'lemon', x: 50, y: 272 },
  { id: 'dipper', x: 186, y: 292 },
  { id: 'berry', x: 312, y: 272 },
];
const CUP = [0, -22, 360, 360];
export const getwellArt = () => `
<svg viewBox="0 0 360 330" aria-hidden="true">
  <ellipse class="soft-shadow" cx="180" cy="216" rx="112" ry="34"/>
  ${picture(scene('tea-cup'), ...CUP)}
  <g class="brew brew--dipper"><ellipse cx="180" cy="120" rx="52" ry="23" fill="#f7a51c"/></g>
  <g class="brew brew--lemon">${picture(scene('tea-inlemon'), ...CUP)}</g>
  <g class="brew brew--berry">${picture(scene('tea-inberry'), ...CUP)}</g>
  <g class="steam"><path d="M158 92 C140 66 176 50 158 20"/><path d="M182 88 C200 60 164 42 186 8"/><path d="M206 92 C190 68 222 52 206 26"/></g>
  ${TREATS.map(({ id, x, y }) => `<g transform="translate(${x} ${y})"><ellipse class="treat-shadow treat--${id}" cy="${id === 'berry' ? 32 : 22}" rx="${id === 'dipper' ? 62 : 46}" ry="12"/><g class="treat treat--${id}">${picture(scene(`tea-${id}`), -90, -90, 180, 180)}</g></g>`).join('')}
</svg>`;

/* Скриня: чотири кадри кришки один над одним, видно один. Ключ лежить поруч і вставляється в замок. */
export const CHEST = { frames: 4, key: [58, 268], lock: [204, 192] };
export const successArt = () => {
  const { frames, key: [x, y] } = CHEST;
  return `
<svg viewBox="0 0 360 330" aria-hidden="true">
  <path class="chest-shadow" d="M42 240 L106 304 L328 276 L322 250 Z"/>
  ${glow('chest-glow', 186, 140, 172)}
  ${range(frames).map((i) => `<g class="chest chest--${i}">${picture(scene(`chest-${i}`), 0, -10, 360, 360)}</g>`).join('')}
  <g transform="translate(${x} ${y})"><g class="chest-key">${picture(scene('key'), -90, -90, 180, 180)}</g></g>
</svg>`;
};

/* Обручки на подушечці: лежать окремо (.ring--a, .ring--b), після з'єднання їх заміняє малюнок пари (.ring-pair). */
export const RINGS = { a: [122, 158], b: [242, 162] };
const flowerAt = (name, x, y, size, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})">${picture(photo(name), -size / 2, -size / 2, size, size)}</g>`;
export const weddingArt = () => `
<svg viewBox="0 0 360 330" aria-hidden="true">
  <ellipse class="soft-shadow" cx="180" cy="246" rx="158" ry="26"/>
  ${picture(scene('pillow'), -38, -38, 436, 436)}
  ${glow('ring-glow', 180, 160, 124)}
  ${['a', 'b'].map((id) => `<g transform="translate(${RINGS[id].join(' ')})"><g class="ring ring--${id}"><ellipse class="ring-shadow" cx="6" cy="44" rx="46" ry="11"/>${picture(scene(`ring-${id}`), -95, -95, 190, 190)}</g></g>`).join('')}
  <g class="ring-pair"><ellipse class="ring-shadow" cx="186" cy="204" rx="74" ry="12"/>${picture(scene('ring-pair'), 85, 63, 190, 190)}</g>
  <ellipse class="ring-shadow" cx="66" cy="290" rx="52" ry="9"/><ellipse class="ring-shadow" cx="308" cy="288" rx="48" ry="9"/>
  ${flowerAt('peony', 44, 252, 74, -14)}${flowerAt('rose', 92, 274, 58, 20)}${flowerAt('rose', 284, 274, 50, -24)}${flowerAt('peony', 322, 256, 66, 30)}
</svg>`;

/* Писанки: ліву тягнуть до правої, після кожного удару з'являється наступна тріщина. */
export const EGGS = {
  left: [96, 262], right: [262, 262], knocks: 3,
  shards: { left: [[196, 300], [142, 318], [172, 322], [112, 322]], right: [[166, 302], [216, 318], [188, 322], [246, 322]] },
};
export const easterArt = () => {
  const { left, right, knocks, shards } = EGGS;
  // Кадр 0 ціла писанка, далі дедалі більші тріщини, останній кадр розбита
  const shells = (color) => range(knocks + 1).map((i) => `<g class="shell shell--${i}">${picture(scene(i ? `egg-${color}-${i}` : `egg-${color}`), -92, -92, 184, 184)}</g>`).join('');
  const pieces = (side, color) => `<g class="shards shards--${side}">${shards[side].map(([x, y], i) => `<g transform="translate(${x} ${y})"><ellipse class="shard-shadow" cx="1" cy="8" rx="13" ry="4"/><g class="shard shard--${i}">${picture(scene(`egg-${color}-bit${i}`), -20, -20, 40, 40)}</g></g>`).join('')}</g>`;
  return `
<svg viewBox="0 0 360 330" aria-hidden="true">
  <ellipse class="soft-shadow" cx="182" cy="212" rx="136" ry="20"/>
  ${picture(scene('easter-basket'), 2, -58, 356, 356)}
  <ellipse class="egg-shadow" cx="${right[0]}" cy="${right[1] + 47}" rx="46" ry="10"/>
  <g transform="translate(${right.join(' ')})"><g class="egg egg--right"><g class="egg-turn">${shells('blue')}</g></g></g>
  <g transform="translate(${left.join(' ')})"><g class="egg egg--left"><ellipse class="egg-shadow" cy="47" rx="46" ry="10"/><g class="egg-turn">${shells('red')}</g></g></g>
  ${pieces('left', 'red')}${pieces('right', 'blue')}
</svg>`;
};

export const ART = {
  months: monthsArt, birthday: birthdayArt, love: loveArt, newyear: newyearArt, thanks: thanksArt, flowers: flowersArt, sorry: sorryArt,
  miss: missArt, getwell: getwellArt, success: successArt, wedding: weddingArt, easter: easterArt,
};
