// Міні-ігри перед листівкою. Кожну можна пропустити: гра не має ставати перешкодою.
import { SPRITES, spriteUrl } from './effects.js';
import { fill } from './i18n.js';
import { el } from './dom.js';

const PAIRS = ['red_heart', 'star', 'cherry_blossom', 'cupcake', 'butterfly', 'gem_stone'];
const CATCH_GOAL = 7;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const shuffle = (list) => {
  for (let i = list.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [list[i], list[k]] = [list[k], list[i]];
  }
  return list;
};
const picture = (name) => el('img', { src: spriteUrl(name), alt: '', width: 128, height: 128, draggable: 'false' });

/**
 * Екрани перед листівкою по черзі: перший екран (cover), далі вибрані ігри.
 * @param {string[]} wanted cover, games (усі вибрані) або назва однієї гри
 * @param {() => void} [onOpen] екранів більше немає, видно саму листівку
 */
export function addGates(ctx, wanted, onOpen) {
  const { p, root } = ctx;
  const chosen = wanted.includes('games') ? p.games : p.games.filter((id) => wanted.includes(id));
  const queue = chosen.map((id, i) => (_, next) => game(ctx, next, id, i, chosen.length));
  if (wanted.includes('cover') && p.cover) queue.unshift(cover);
  const behind = root.querySelectorAll('.card__inner, .frost');
  const next = () => {
    const gate = queue.shift();
    behind.forEach((node) => { node.inert = Boolean(gate); });
    if (gate) gate(ctx, next);
    else onOpen?.();
  };
  next();
}

const timers = (cleanups) => (fn, ms) => {
  const timer = setTimeout(fn, ms);
  cleanups.push(() => clearTimeout(timer));
};

/** Додає екран і повертає функцію, що закриває його один раз. */
function mount(ctx, gate, next) {
  const later = timers(ctx.cleanups);
  ctx.root.append(gate);
  return () => {
    if (gate.classList.contains('is-gone')) return;
    gate.classList.add('is-gone');
    later(() => gate.remove(), 500);
    next();
  };
}

function cover(ctx, next) {
  const { p, t, picture: heroPicture } = ctx;
  const hero = p.hero === 'none'
    ? el('img', { class: 'hero', src: spriteUrl('love_letter'), alt: '', width: 128, height: 128, draggable: 'false' })
    : heroPicture('');
  const yes = el('button', { class: 'card-btn', type: 'button', text: p.coverYes || t.shared.coverYes, onclick: () => close() });
  const no = el('button', { class: 'card-btn card-btn--quiet', type: 'button', text: p.coverNo || t.shared.coverNo });
  const choice = el('div', { class: 'choice' }, yes, no);
  let refusals = 0;
  // Відмова щоразу меншає, а згода росте; після четвертої лишається тільки згода
  no.addEventListener('click', () => {
    refusals += 1;
    choice.style.setProperty('--refusals', refusals);
    hero.getAnimations?.().forEach((a) => { a.currentTime = 0; });
    if (refusals === 4) { no.remove(); yes.focus({ preventScroll: true }); }
  });
  const words = el('p', { class: 'gate__title', text: p.cover });
  const close = mount(ctx, el('section', { class: 'gate gate--cover' },
    el('p', { class: 'card__to', text: p.to }), el('div', { class: 'gate__hero' }, hero), words, choice), next);
  ctx.write([words], 350);
}

function game(ctx, next, id, at, total) {
  const { p, t, cleanups } = ctx;
  const later = timers(cleanups);
  const heading = el('p', { class: 'gate__title', 'aria-live': 'polite' });
  const field = el('div', { class: `gate__field gate__field--${id}` });
  const gate = el('section', { class: 'gate' },
    total > 1 && el('p', { class: 'gate__count', text: fill(t.gameCount, { n: at + 1, total }) }),
    heading, field,
    el('button', { class: 'gate__skip', type: 'button', text: t.skipGame, onclick: () => close() }));
  const close = mount(ctx, gate, next);
  PLAY[id]({
    ctx, p, t, heading, field, later, win: (wait = 650) => later(close, wait), isDone: () => gate.classList.contains('is-gone') || !gate.isConnected,
  });
}

/* ---------- Загадки: запитання, відповіді й підказка від автора ---------- */
function riddles({ ctx, p, t, heading, field, later, win }) {
  const total = p.riddles.length;
  if (!total) return win(0);
  const show = (at) => {
    const { q, answers, right, hint } = p.riddles[at];
    heading.textContent = total > 1 ? fill(t.riddleOf, { n: at + 1, total }) : t.riddle;
    const note = el('p', { class: 'riddle__note', role: 'status' });
    const options = shuffle(answers.map((text, i) => ({ text, i }))).map(({ text, i }) => {
      const button = el('button', { class: 'riddle__answer', type: 'button', text });
      button.addEventListener('click', () => {
        if (i !== right) {
          button.disabled = true;
          button.classList.add('is-wrong');
          note.textContent = t.riddleWrong;
          return;
        }
        button.classList.add('is-right');
        options.forEach((b) => { if (b !== button) b.disabled = true; });
        note.textContent = t.riddleRight;
        if (at + 1 < total) later(() => { show(at + 1); field.querySelector('button')?.focus({ preventScroll: true }); }, 900);
        else win(900);
      }, { once: true });
      return button;
    });
    const help = hint && el('button', { class: 'riddle__hint', type: 'button', text: t.riddleHint, onclick: () => { help.remove(); note.textContent = hint; } });
    const hero = p.hero !== 'none' && ctx.picture('hero--riddle');
    field.replaceChildren(el('div', { class: 'riddle' }, hero, el('p', { class: 'riddle__q', text: q }), el('div', { class: 'riddle__answers' }, ...options), help, note));
  };
  show(0);
}

/* ---------- Слово: літери-кульки треба торкнути по порядку ---------- */
function word({ p, t, heading, field, win }) {
  heading.textContent = t.gameWord;
  const letters = [...(p.word || t.word).toUpperCase()];
  let at = 0;
  const slots = letters.map(() => el('span', { class: 'word__slot' }));
  let order = letters.map((_, i) => i);
  for (let tries = 0; tries < 8 && order.every((i, k) => letters[i] === letters[k]); tries++) order = shuffle([...order]);
  const balls = order.map((i, k) => {
    const ball = el('button', { class: `word__ball word__ball--${k % 3}`, type: 'button', text: letters[i] });
    ball.style.setProperty('--delay', `${k * -0.37}s`);
    ball.addEventListener('click', () => {
      if (letters[i] !== letters[at]) {
        ball.classList.remove('is-wrong');
        void ball.offsetWidth; // щоб тремтіння почалося спочатку
        ball.classList.add('is-wrong');
        return;
      }
      slots[at].textContent = letters[i];
      slots[at].classList.add('is-full');
      ball.disabled = true;
      at += 1;
      if (at === letters.length) { field.classList.add('is-solved'); win(1300); }
    });
    return ball;
  });
  field.append(el('div', { class: 'word__slots', role: 'img', 'aria-label': fill(t.wordSlots, { n: letters.length }) }, ...slots), el('div', { class: 'word__balls' }, ...balls));
}

/* ---------- Пазл: дві частинки міняються місцями ---------- */
function puzzle({ ctx, t, heading, field, win }) {
  heading.textContent = t.gamePuzzle;
  const SIDE = 3;
  const n = SIDE * SIDE;
  let order;
  do order = shuffle([...Array(n).keys()]); while (order.some((piece, place) => piece === place));
  let chosen = null;
  const places = order.map((piece, place) => {
    const button = el('button', { class: 'piece', type: 'button', 'aria-label': fill(t.piece, { n: place + 1 }) });
    button.addEventListener('click', () => pick(place));
    return button;
  });
  // Кожна частинка показує свій шматок тієї самої картинки
  const pieces = [...Array(n).keys()].map((piece) => {
    const view = el('span', { class: 'piece__view' }, ...ctx.puzzlePicture());
    view.style.setProperty('--px', piece % SIDE);
    view.style.setProperty('--py', Math.floor(piece / SIDE));
    return view;
  });
  const paint = () => places.forEach((button, place) => {
    button.replaceChildren(pieces[order[place]]);
    button.classList.toggle('is-home', order[place] === place);
    button.classList.toggle('is-chosen', chosen === place);
    button.setAttribute('aria-pressed', String(chosen === place));
  });
  const pick = (place) => {
    if (order[place] === place) return;
    if (chosen === null || chosen === place) chosen = chosen === place ? null : place;
    else {
      [order[chosen], order[place]] = [order[place], order[chosen]];
      chosen = null;
    }
    paint();
    if (order.every((piece, k) => piece === k)) { board.classList.add('is-solved'); win(1200); }
  };
  const board = el('div', { class: 'puzzle' }, ...places);
  field.append(board);
  paint();
}

function memory({ t, heading, field, later, win }) {
  heading.textContent = t.gameMemory;
  let open = [];
  let left = PAIRS.length;
  let locked = false;

  const flip = (tile, name) => {
    if (locked || tile.classList.contains('is-open')) return;
    tile.classList.add('is-open');
    open.push({ tile, name });
    if (open.length < 2) return;
    const [a, b] = open;
    open = [];
    if (a.name === b.name) {
      for (const { tile: matched } of [a, b]) { matched.classList.add('is-matched'); matched.disabled = true; }
      if (--left === 0) win();
      return;
    }
    locked = true;
    later(() => {
      a.tile.classList.remove('is-open');
      b.tile.classList.remove('is-open');
      locked = false;
    }, 800);
  };

  field.append(...shuffle([...PAIRS, ...PAIRS]).map((name, i) => {
    const tile = el('button', { class: 'tile', type: 'button', 'aria-label': fill(t.tile, { n: i + 1 }) },
      el('span', { class: 'tile__inner' }, el('span', { class: 'tile__back' }), el('span', { class: 'tile__face' }, picture(name))));
    tile.addEventListener('click', () => flip(tile, name));
    return tile;
  }));
}

function catching({ p, t, heading, field, later, win, isDone }) {
  const names = SPRITES[p.effect] ?? SPRITES.hearts;
  let caught = 0;
  const show = () => { heading.textContent = fill(t.gameCatch, { n: caught, goal: CATCH_GOAL }); };

  const spawn = () => {
    if (isDone() || caught >= CATCH_GOAL) return;
    if (field.childElementCount < 6) {
      const item = el('button', { class: 'falling', type: 'button', 'aria-label': t.catchOne }, picture(names[Math.floor(Math.random() * names.length)]));
      item.style.left = `${8 + Math.random() * 74}%`;
      const grab = () => {
        if (item.classList.contains('is-caught')) return;
        item.classList.add('is-caught');
        caught += 1;
        show();
        later(() => item.remove(), 260);
        if (caught === CATCH_GOAL) win();
      };
      // pointerdown, бо рухому ціль складно влучити повним кліком
      item.addEventListener('pointerdown', grab);
      item.addEventListener('click', grab);
      field.append(item);
      if (reducedMotion.matches) {
        item.style.top = `${10 + Math.random() * 70}%`;
      } else {
        const fall = item.animate(
          [{ transform: 'translateY(-70px) rotate(-14deg)' }, { transform: `translateY(${field.clientHeight + 20}px) rotate(14deg)` }],
          { duration: 3000 + Math.random() * 1400, easing: 'linear', fill: 'both' });
        fall.onfinish = () => item.remove();
      }
    }
    later(spawn, 520);
  };
  show();
  spawn();
}

const PLAY = { riddles, word, puzzle, memory, catch: catching };
