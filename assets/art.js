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

export const ART = { months: monthsArt, birthday: birthdayArt, love: loveArt, newyear: newyearArt, thanks: thanksArt };
