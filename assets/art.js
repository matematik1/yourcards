// Ілюстрації пресетів. Кожна функція повертає SVG-рядок без користувацьких даних:
// усе, що ввела людина, додається окремо через textContent (див. src/card.js).
// Кольори приходять із CSS-змінних теми через класи f-* (заливка) та s-* (контур).

const HEART = 'M0 -9 C-6 -21 -25 -18 -25 -2 C-25 12 -8 20 0 29 C8 20 25 12 25 -2 C25 -18 6 -21 0 -9 Z';
const range = (n) => Array.from({ length: n }, (_, i) => i);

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

export const monthsArt = () => `
<svg viewBox="0 0 360 390" aria-hidden="true">
  <circle class="f-moon" cx="180" cy="215" r="152"/>
  <circle class="f-crater" cx="82" cy="200" r="15"/><circle class="f-crater" cx="282" cy="226" r="20"/><circle class="f-crater" cx="258" cy="150" r="9"/><circle class="f-crater" cx="96" cy="262" r="8"/>
  <path class="s-dark" stroke-width="9" d="M-10 312 C80 296 270 296 370 308"/>
  <path class="s-dark" stroke-width="4" d="M40 304 C34 290 26 284 14 280 M318 303 C326 288 336 284 348 282"/>
  <path class="f-accent" d="M14 280 c-9 -2 -13 -9 -11 -16 c8 0 13 7 11 16 M348 282 c9 -2 13 -9 11 -16 c-8 0 -13 7 -11 16 M30 288 c-2 -9 3 -15 10 -16 c3 8 -1 14 -10 16"/>
  <g class="cats">${cat(false)}${cat(true)}</g>
</svg>`;

export const CANDLES = 5;
const candleX = (i) => 96 + i * 42;

export const birthdayArt = () => `
<svg viewBox="0 0 360 310" aria-hidden="true">
  <ellipse class="f-ground" cx="180" cy="284" rx="160" ry="18"/>
  <path class="f-paper" d="M36 268 H324 C318 286 300 290 282 290 H78 C60 290 42 286 36 268 Z"/>
  <rect class="f-accent" x="56" y="184" width="248" height="86" rx="12"/>
  <path class="f-paper" d="M56 200 C56 186 64 178 78 178 H282 C296 178 304 186 304 200 V214 C304 226 288 226 288 214 C288 204 272 204 272 216 V228 C272 240 254 240 254 228 V216 C254 206 238 206 238 216 C238 228 220 228 220 216 C220 206 204 206 204 218 V232 C204 244 186 244 186 232 V218 C186 206 170 206 170 216 C170 226 152 226 152 216 C152 206 136 206 136 216 V226 C136 238 118 238 118 226 V214 C118 204 102 204 102 214 C102 224 86 224 86 212 C86 204 72 204 72 214 C72 226 56 226 56 214 Z"/>
  <rect class="f-accent2" x="76" y="116" width="208" height="66" rx="10"/>
  <path class="s-paper" stroke-width="7" stroke-dasharray="0 17" d="M86 166 H280"/>
  <path class="s-paper" stroke-width="7" stroke-dasharray="0 19" d="M66 262 H300"/>
  ${range(CANDLES).map((i) => `
  <g class="candle" data-candle="${i}">
    <rect class="f-paper" x="${candleX(i) - 6}" y="68" width="12" height="50" rx="3"/>
    <path class="s-accent" stroke-width="4" d="M${candleX(i) - 5} 82 l10 -7 M${candleX(i) - 5} 96 l10 -7 M${candleX(i) - 5} 110 l10 -7"/>
    <path class="s-dark" stroke-width="2.5" d="M${candleX(i)} 68 v-8"/>
    <g class="flame"><path class="f-flame" d="M${candleX(i)} 26 C${candleX(i) + 13} 42 ${candleX(i) + 11} 60 ${candleX(i)} 60 C${candleX(i) - 11} 60 ${candleX(i) - 13} 42 ${candleX(i)} 26 Z"/><path class="f-flame-core" d="M${candleX(i)} 42 C${candleX(i) + 6} 50 ${candleX(i) + 5} 58 ${candleX(i)} 58 C${candleX(i) - 5} 58 ${candleX(i) - 6} 50 ${candleX(i)} 42 Z"/></g>
    <path class="smoke" d="M${candleX(i)} 56 c-7 -8 7 -13 0 -22 c-6 -8 5 -12 1 -20"/>
  </g>`).join('')}
</svg>`;
/** Центри полумʼя в частках від ілюстрації: по них стають кнопки. */
export const candlePosition = (i) => ({ x: candleX(i) / 360, y: 60 / 310 });

export const loveArt = () => `
<svg viewBox="0 0 360 300" aria-hidden="true">
  <ellipse class="f-ground" cx="196" cy="274" rx="124" ry="14"/>
  <g class="goose">
    <path class="s-beak" stroke-width="8" d="M178 228 V268 M218 228 V268 M178 268 H158 M218 268 H198"/>
    <path class="f-paper" d="M98 186 C98 146 146 140 194 150 C236 158 266 146 298 116 C306 176 276 240 200 244 C134 246 98 228 98 186 Z"/>
    <path class="s-paper" stroke-width="42" d="M126 190 C100 150 146 124 128 80"/>
    <circle class="f-paper" cx="126" cy="74" r="29"/>
    <path class="f-shade" d="M164 184 C196 160 240 176 266 156 C262 204 222 218 190 212 C170 208 158 198 164 184 Z"/>
    <path class="s-shade" stroke-width="5" d="M214 196 C230 194 242 186 250 176"/>
    <path class="f-beak" d="M102 60 C84 60 66 70 54 82 C70 90 90 92 104 88 Z"/>
    <path class="s-ink" stroke-width="2.5" d="M64 82 C78 82 90 80 100 76"/>
    <circle class="f-blush" cx="132" cy="88" r="8"/>
    <circle class="f-dark eye-open" cx="118" cy="66" r="5"/>
    <path class="s-dark eye-happy" stroke-width="4" d="M111 68 C113 60 122 60 125 68"/>
    <path class="f-accent" d="M104 134 C116 144 136 146 150 140 L152 154 C136 162 112 158 100 148 Z"/>
    <path class="f-accent" d="M108 150 L88 178 L102 176 L108 190 L124 156 Z"/>
    <g class="goose-heart"><path class="s-ink" stroke-width="2" d="M60 84 V118"/><g transform="translate(60 134) scale(1.15)"><path class="f-accent2" d="${HEART}"/></g></g>
  </g>
</svg>`;

const BULBS = [[180, 104], [150, 138], [206, 146], [130, 192], [182, 188], [228, 200], [112, 248], [164, 244], [212, 252], [252, 246]];

export const newyearArt = () => `
<svg viewBox="0 0 360 330" aria-hidden="true">
  <path class="f-ground" d="M-500 300 C-300 276 -120 312 0 284 C80 264 150 284 210 276 C280 266 330 272 380 286 C520 312 700 270 860 300 V1200 H-500 Z"/>
  <g class="house">
    <rect class="f-dark" x="24" y="212" width="86" height="70"/>
    <path class="f-paper" d="M12 218 L67 168 L122 218 C116 226 108 222 104 218 L67 186 L30 218 C26 222 18 226 12 218 Z"/>
    <path class="f-dark" d="M30 216 L67 184 L104 216 Z"/>
    <rect class="f-flame" x="42" y="232" width="20" height="22" rx="2"/><rect class="f-flame" x="74" y="232" width="20" height="22" rx="2"/>
  </g>
  <rect class="f-dark" x="170" y="270" width="22" height="28" rx="3"/>
  <path class="f-tree" d="M181 58 C196 96 218 118 238 128 C228 136 218 138 210 138 C226 164 246 182 266 192 C254 200 242 202 230 201 C246 228 266 246 290 256 C250 282 112 282 72 256 C96 246 116 228 132 201 C120 202 108 200 96 192 C116 182 136 164 152 138 C144 138 134 136 124 128 C144 118 166 96 181 58 Z"/>
  <path class="s-garland" stroke-width="2.5" d="M146 132 C172 152 200 152 222 132 M116 190 C150 216 210 218 248 190 M88 254 C140 276 224 276 276 252"/>
  ${BULBS.map(([x, y], i) => `<circle class="bulb bulb-${i % 3}" cx="${x}" cy="${y}" r="7.5"/>`).join('')}
  <path class="f-flame" d="M181 30 L188 48 L207 49 L192 61 L197 80 L181 69 L165 80 L170 61 L155 49 L174 48 Z"/>
  <g><rect class="f-accent" x="258" y="252" width="58" height="46" rx="4"/><rect class="f-accent2" x="281" y="252" width="12" height="46"/><rect class="f-accent" x="252" y="244" width="70" height="14" rx="4"/><rect class="f-accent2" x="281" y="244" width="12" height="14"/><path class="s-accent2" stroke-width="6" d="M287 243 C262 240 266 220 276 224 C284 227 286 236 287 243 C288 236 290 227 298 224 C308 220 312 240 287 243"/></g>
</svg>`;

const poppy = (x, y, s, h) => `
  <g class="flower"><path class="s-stem" stroke-width="4" d="M${x} ${y} C${x + 6} ${y + h * 0.4} ${x - 6} ${y + h * 0.7} ${x} ${y + h}"/>
  <path class="f-stem" d="M${x} ${y + h * 0.65} c14 -4 20 -14 22 -24 c-14 2 -22 12 -22 24"/>
  <g transform="translate(${x} ${y}) scale(${s})"><path class="f-poppy" d="M0 4 C-34 6 -34 -30 -8 -26 C-2 -34 10 -32 12 -25 C34 -28 34 6 0 4 Z"/><path class="f-poppy2" d="M0 6 C-20 8 -22 -14 0 -13 C22 -14 20 8 0 6 Z"/><circle class="f-dark" cy="-3" r="5.5"/></g></g>`;
const cornflower = (x, y, s, h) => `
  <g class="flower"><path class="s-stem" stroke-width="3.5" d="M${x} ${y} C${x - 6} ${y + h * 0.4} ${x + 5} ${y + h * 0.7} ${x} ${y + h}"/>
  <g transform="translate(${x} ${y}) scale(${s})">${range(8).map((i) => `<path class="f-corn" transform="rotate(${i * 45})" d="M0 0 L-7 -19 L-3 -16 L0 -23 L3 -16 L7 -19 Z"/>`).join('')}<circle class="f-dark" r="5"/></g></g>`;
const daisy = (x, y, s, h) => `
  <g class="flower"><path class="s-stem" stroke-width="3.5" d="M${x} ${y} C${x + 5} ${y + h * 0.4} ${x - 4} ${y + h * 0.7} ${x} ${y + h}"/>
  <g transform="translate(${x} ${y}) scale(${s})">${range(9).map((i) => `<ellipse class="f-paper" transform="rotate(${i * 40})" cx="0" cy="-13" rx="5" ry="10"/>`).join('')}<circle class="f-flame" r="7"/></g></g>`;

export const thanksArt = () => `
<svg viewBox="0 0 360 320" aria-hidden="true">
  <g class="flowers-back">${poppy(62, 72, 1.15, 210)}${cornflower(112, 40, 1.05, 240)}${daisy(158, 66, 1, 200)}${cornflower(206, 56, 0.95, 220)}${poppy(254, 40, 1.2, 230)}${daisy(306, 84, 1.1, 190)}</g>
  <path class="f-env-in env-flap-open" d="M52 158 H308 L190 240 C184 245 176 245 170 240 Z"/>
  <path class="f-env-in" d="M52 158 H308 V292 H52 Z"/>
  <g class="env-letter"><rect class="f-paper" x="70" y="150" width="220" height="130" rx="4"/><path class="s-shade" stroke-width="5" d="M92 174 H242 M92 194 H262 M92 214 H220"/></g>
  <path class="f-env" d="M52 158 L180 246 L308 158 V286 C308 292 304 296 298 296 H62 C56 296 52 292 52 286 Z"/>
  <path class="s-env-line" stroke-width="2.5" d="M55 293 L150 226 M305 293 L210 226"/>
  <g class="env-flap"><path class="f-env-flap" d="M52 158 H308 L190 240 C184 245 176 245 170 240 Z"/></g>
  <g class="env-seal"><circle class="f-accent" cx="180" cy="226" r="23"/><g transform="translate(180 223) scale(.46)"><path class="f-paper" d="${HEART}"/></g></g>
</svg>`;

/* Букет складено з вирізаних фото (assets/flowers). Квітка стоїть основою стебла в точці (0, 0),
   голівка лежить на кінці стебла. Для кожного фото: ширина, висота, де знизу по ширині стебло,
   на скільки воно заходить під голівку. */
const photo = (id) => new URL(`./flowers/${id}.webp`, import.meta.url).href;
const HEADS = {
  tulip: [33, 60, 0.6], blush: [33, 44, 0.27], rose: [46, 62, 0.55, 20], peony: [60, 55, 0.5], sunflower: [66, 64, 0.5],
  chamomile: [46, 46, 0.5], cornflower: [52, 38, 0.47], poppy: [52, 55, 0.53], goldenrod: [64, 56, 0.46], gerbera: [54, 57, 0.52], aster: [62, 58, 0.47],
};
const image = (id, x, y, w, h, extra = '') => `<image href="${photo(id)}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"${extra}/>`;
const stalk = (length, w = 4.6) => image('stem', -w / 2, -length, w, length, ' preserveAspectRatio="none"');
const bloom = (id, length, scale) => {
  const [w, h, join, under = 4] = HEADS[id].map((v, i) => (i === 2 ? v : v * scale));
  return stalk(length + under) + image(id, -w * join, -length - h + 5, w, h);
};
export const flowerArt = (id) => `<svg viewBox="-36 -126 72 130" aria-hidden="true">${bloom(id, 56, 1)}</svg>`;

/* Вази й обгортки. rim: висота горла, half: половина його ширини. Стебла не виходять за ці межі. */
let uid = 0; // градієнти мають власні id, бо на сторінці буває кілька ваз
const shaded = (d, fill, inside = '') => {
  const id = `v${uid++}`;
  return `<defs><linearGradient id="${id}"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset=".2" stop-color="#fff" stop-opacity=".34"/><stop offset=".46" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient><clipPath id="${id}c"><path d="${d}"/></clipPath></defs>
  <path ${fill} d="${d}"/><g clip-path="url(#${id}c)">${inside}</g><path fill="url(#${id})" d="${d}"/>`;
};
const lines = (d, stroke, width) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const mouth = (y, half, fill) => `<ellipse cx="180" cy="${y}" rx="${half}" ry="5" fill="${fill}"/>`;
const ribbon = (color, dark) => `<path fill="${dark}" d="M176 262 L158 300 L170 296 L178 304 L183 266 Z M184 262 L200 302 L190 297 L182 303 L178 266 Z"/><path fill="${color}" d="M178 258 C158 232 132 240 138 256 C142 270 164 268 178 262 Z M182 258 C202 232 228 240 222 256 C218 270 196 268 182 262 Z"/><path fill="${dark}" d="M174 258 C162 246 150 246 148 254 C152 262 164 262 174 260 Z M186 258 C198 246 210 246 212 254 C208 262 196 262 186 260 Z"/><rect x="171" y="250" width="18" height="17" rx="6" fill="${color}"/>`;
const wrap = ({ back, fold, front, edge, bow, bowDark }) => ({
  rim: 204, half: 40,
  back: `<g>${[-9, -3, 4, 10].map((r) => `<g transform="translate(180 262) rotate(${180 + r})">${stalk(40)}</g>`).join('')}</g>
    <path fill="${back}" d="M180 270 L88 188 L62 100 L106 114 L132 66 L176 94 L220 62 L250 110 L300 94 L276 186 Z"/><path fill="${fold}" d="M106 114 L132 66 L176 94 L166 190 Z M250 110 L300 94 L276 186 L214 196 Z"/>`,
  front: `${shaded('M182 272 L92 182 C112 200 146 214 196 210 L196 264 Z', `fill="${front}"`)}${shaded('M176 272 L268 180 C246 202 214 218 158 222 Z', `fill="${front}"`)}${lines('M268 180 C246 202 214 218 158 222', edge, 2)}${ribbon(bow, bowDark)}`,
});
const GLASS = 'M142 184 H218 L210 296 Q209 304 201 304 H159 Q151 304 150 296 Z';
const BASKET = 'M124 220 H236 L224 297 Q223 304 216 304 H144 Q137 304 136 297 Z';
export const VESSELS = {
  classic: () => ({
    rim: 193, half: 28, back: mouth(193, 30, '#0a2433'),
    front: shaded('M150 192 C160 197 200 197 210 192 C213 192 214 195 213 198 C208 214 224 232 224 262 C224 290 212 304 196 304 H164 C148 304 136 290 136 262 C136 232 152 214 147 198 C146 195 147 192 150 192 Z', 'class="f-vase"',
      '<path class="s-vase" stroke-width="5" d="M130 246 C142 254 154 238 168 246 C182 254 194 238 208 246 C216 250 222 246 230 242 M130 264 C142 272 154 256 168 264 C182 272 194 256 208 264 C216 268 222 264 230 260"/>'),
  }),
  jug: () => ({
    rim: 190, half: 30, back: `${lines('M214 206 C254 196 258 252 220 262', '#dfe5ef', 10)}${mouth(190, 34, '#7d8aa3')}`,
    front: shaded('M144 187 C158 196 204 196 216 188 C212 210 228 226 228 260 C228 290 212 304 194 304 H166 C148 304 132 290 132 260 C132 226 150 212 144 187 Z', 'fill="#f6f8fc"',
      `${lines('M120 236 H240 M120 280 H240', '#3f6fb5', 4)}${range(8).map((i) => `<g transform="translate(${134 + i * 14} 258)"><path fill="#3f6fb5" d="M0 -12 C6 -6 6 6 0 12 C-6 6 -6 -6 0 -12 Z"/></g>`).join('')}`),
  }),
  glass: () => ({
    rim: 186, half: 32,
    back: `<path fill="#fff" fill-opacity=".22" d="${GLASS}"/><path fill="#7fc4ea" fill-opacity=".34" d="M144.5 212 H215.5 L210 296 Q209 304 201 304 H159 Q151 304 150 296 Z"/>
      ${[[-20, 13], [-11, 6], [-3, -9], [5, 4], [13, -7], [20, -13]].map(([x, r]) => `<g transform="translate(${180 - x * 0.7} 297) rotate(${r})">${stalk(108, 4)}</g>`).join('')}`,
    front: `${shaded(GLASS, 'fill="#fff" fill-opacity=".12"')}<ellipse cx="180" cy="212" rx="35.5" ry="4" fill="#fff" fill-opacity=".35"/>${lines(GLASS, '#fff', 2.5)}<ellipse cx="180" cy="184" rx="38" ry="5" fill="none" stroke="#fff" stroke-width="2.5"/>${lines('M153 200 L158 282', 'rgba(255,255,255,.75)', 5)}`,
  }),
  basket: () => ({
    rim: 214, half: 48, back: mouth(214, 56, '#4a2c14'),
    front: `${shaded(BASKET, 'fill="#b97f45"', `${range(7).map((i) => lines(range(13).map((k) => `${k ? 'L' : 'M'}${120 + k * 10} ${232 + i * 11 + ((k + i) % 2 ? 4 : -4)}`).join(' '), i % 2 ? '#8f5c2c' : '#d9a566', 4.5)).join('')}`)}
      ${shaded('M122 211 C150 219 210 219 238 211 Q243 211 243 217 Q243 225 236 226 C208 232 152 232 124 226 Q117 225 117 217 Q117 211 122 211 Z', 'fill="#cf9655"', lines(range(14).map((k) => `M${116 + k * 10} 230 L${124 + k * 10} 208`).join(' '), '#97622f', 3.5))}`,
  }),
  kraft: () => wrap({ back: '#a87643', fold: '#bd8a55', front: '#d3a26b', edge: '#a87643', bow: '#c8243f', bowDark: '#8f1730' }),
  tissue: () => wrap({ back: '#e6dcdc', fold: '#f3ebea', front: '#fffaf7', edge: '#d9cccb', bow: '#e58aa6', bowDark: '#b95a7a' }),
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
    const x = 32 + (slot >> 1) * 40 + (front >= 0 ? 0 : 18);
    const loose = [side > 0 ? x : 360 - x, front >= 0 ? 298 + (slot >> 1) * 10 : 270 + (slot >> 1) * 4, side * (slot % 3 === 0 ? -6 : 4)];
    return { loose, vase: standing(vessel, angle), length, scale, width: HEADS[id][0] * scale, height: length + head };
  });
}

const DEFAULT_BOUQUET = ['goldenrod', 'tulip', 'chamomile', 'blush', 'tulip'];
const arrangement = ({ bouquet = DEFAULT_BOUQUET, vase = 'classic', greens = 'lush' } = {}) => {
  const vessel = VESSELS[vase]();
  const spots = bouquetSpots(bouquet, vase);
  const size = bouquet.length <= 3 ? 0.9 : bouquet.length <= 5 ? 1 : 1.14;
  return `<ellipse class="vase-shadow" cx="182" cy="303" rx="52" ry="8"/>${vessel.back}${greenery(greens, vessel, size)}
  ${bouquet.map((id, i) => { const { vase: [x, y, r], length, scale } = spots[i]; return `<g class="bloom" transform="translate(${x} ${y}) rotate(${r})">${bloom(id, length, scale)}</g>`; }).join('')}
  <g class="vase">${vessel.front}</g>`;
};
export const bouquetArt = (payload) => `<svg viewBox="40 14 280 298" aria-hidden="true">${arrangement(payload)}</svg>`;

export const flowersArt = (payload) => `
<svg viewBox="0 0 360 330" aria-hidden="true">
  <path class="f-ground" d="M-500 284 C-200 262 40 290 180 280 C320 270 560 292 860 276 V1200 H-500 Z"/>
  ${arrangement(payload)}
</svg>`;

const DROPS = [[62, 128], [96, 170], [40, 214], [84, 246], [128, 124], [250, 130], [286, 176], [318, 220], [268, 236], [322, 132], [28, 160], [226, 118]];

export const sorryArt = () => `
<svg viewBox="0 0 360 320" aria-hidden="true">
  <path class="f-ground" d="M-500 278 C-200 262 40 284 180 276 C320 268 560 286 860 272 V1200 H-500 Z"/>
  <g class="sun"><circle class="f-flame" cx="262" cy="62" r="34"/><path class="s-flame" stroke-width="7" d="M262 12 V2 M262 122 V112 M312 62 H322 M202 62 H212 M297 27 L304 20 M220 104 L227 97 M297 97 L304 104 M220 20 L227 27"/></g>
  <g class="drops">${DROPS.map(([x, y], i) => `<path class="drop drop-${i % 3}" d="M${x} ${y} l-5 17"/>`).join('')}</g>
  <g class="cloud"><path class="f-cloud" d="M104 96 C74 96 66 58 98 54 C98 26 140 16 154 38 C172 16 214 24 214 52 C252 48 262 94 224 96 Z"/></g>
  <g class="kitty"><ellipse class="cat-shadow" cx="180" cy="292" rx="88" ry="10"/>
  <path class="s-fur tail" stroke-width="20" d="M232 276 C282 282 288 238 262 228"/>
  <path class="f-fur" d="M112 292 C104 236 136 196 180 196 C224 196 256 236 248 292 Z"/>
  <path class="f-paper" d="M152 292 C146 256 160 232 180 232 C200 232 214 256 208 292 Z"/>
  <path class="s-stripe" stroke-width="6" d="M118 250 C126 252 132 254 137 258 M116 270 C124 271 130 272 135 275 M242 250 C234 252 228 254 223 258 M244 270 C236 271 230 272 225 275"/>
  <g class="cat-head">
    <g class="ear-l"><path class="f-fur" d="M124 150 L112 100 L160 124 Z"/><path class="f-blush2" d="M127 137 L122 113 L145 125 Z"/></g>
    <g class="ear-r"><path class="f-fur" d="M236 150 L248 100 L200 124 Z"/><path class="f-blush2" d="M233 137 L238 113 L215 125 Z"/></g>
    <path class="f-fur" d="M180 114 C222 114 250 138 250 170 C250 202 220 218 180 218 C140 218 110 202 110 170 C110 138 138 114 180 114 Z"/>
    <path class="s-stripe" stroke-width="6" d="M180 118 V136 M163 121 L166 134 M197 121 L194 134"/>
    <ellipse class="f-paper" cx="180" cy="194" rx="27" ry="19"/>
    <circle class="f-blush2" cx="130" cy="190" r="9"/><circle class="f-blush2" cx="230" cy="190" r="9"/>
    <g class="face-sad"><path class="s-dark" stroke-width="5" d="M134 152 L154 144 M226 152 L206 144"/><circle class="f-dark" cx="149" cy="170" r="11"/><circle class="f-dark" cx="211" cy="170" r="11"/><circle class="f-paper" cx="153" cy="166" r="4"/><circle class="f-paper" cx="215" cy="166" r="4"/><path class="s-dark" stroke-width="4" d="M169 206 C173 198 187 198 191 206"/><path class="f-tear" d="M140 184 C147 193 147 201 140 202 C133 201 133 193 140 184 Z"/></g>
    <g class="face-happy"><path class="s-dark" stroke-width="5" d="M137 172 C141 160 157 160 161 172 M199 172 C203 160 219 160 223 172"/><path class="s-dark" stroke-width="4" d="M166 197 C168 206 178 206 180 197 C182 206 192 206 194 197"/></g>
    <path class="f-accent" d="M173 184 H187 C188 190 184 193 180 194 C176 193 172 190 173 184 Z"/>
  </g>
  <ellipse class="f-fur" cx="158" cy="288" rx="19" ry="11"/><ellipse class="f-fur" cx="202" cy="288" rx="19" ry="11"/></g>
</svg>`;

export const ART = {
  months: monthsArt, birthday: birthdayArt, love: loveArt, newyear: newyearArt, thanks: thanksArt, flowers: flowersArt, sorry: sorryArt,
};
