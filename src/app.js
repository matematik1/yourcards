// Конструктор: вибір марки, форма, живе прев'ю, створення посилання.
import { BOUQUETS, CUSTOM_HEROES, FLOWERS, LIVE_HEROES, REPLACED_HEROES, TEMPLATES, TEMPLATE_IDS, LANGS, heartsFor } from '../assets/templates.js';
import { ART, backdropUrl, bouquetArt, flowerArt } from '../assets/art.js';
import { GUEST_DAILY_LIMIT, TURNSTILE_SITE_KEY } from './config.js';
import { createCard, deleteCard, getLimit, getViews } from './db.js';
import { region } from './region.js';
import { heroUrl, renderCard } from './card.js';
import { SPRITES, spriteUrl } from './effects.js';
import { validateCard, lengthOf } from './validate.js';
import { CARD, UI, LANG_FULL, LANG_NAMES, SLUG, browserLang, fill, inLang } from './i18n.js';
import { el, svg } from './dom.js';
import { preparePhoto } from './photo.js';
import { SHELF_MAX, loadShelf, putOnShelf, takeOffShelf } from './shelf.js';
import { QR_STYLES, STYLE_FOR, drawQr, saveCanvas } from './qr.js';

const ROOT = new URL('../', import.meta.url); // корінь сайту: сторінка може лежати і в ньому, і в папці мови
const $ = (id) => document.getElementById(id);
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* приватний режим */ }
  },
};

const SHARED = ['to', 'from', 'lang']; // спільні для всіх шаблонів
const COVER = ['cover', 'coverYes', 'coverNo'];
const GAME_FIELDS = ['word', 'riddles'];
const FINAL_FIELDS = ['message', 'from', 'bouquet', 'vase', 'greens']; // видно лише у фіналі

/* Кроки створення. Поля, яких тут немає, стоять на кроці «Слова». */
const STEP_FIELDS = {
  moments: ['count', 'unit', 'moments'],
  question: ['title', 'yes', 'no'],
  bouquet: ['vase', 'greens', 'bouquet'],
  hero: ['heroPlace', 'hero'],
  look: ['theme', 'effect', 'motion', 'typing', 'typingSpeed'],
  surprise: [...COVER, 'games', 'word', 'riddles'],
};
/** Крок, який є лише в цього приводу. */
const OWN_STEP = { months: 'moments', love: 'question', flowers: 'bouquet' };
const stepsOf = (id) => ['occasion', OWN_STEP[id], 'words', 'hero', 'look', 'surprise', 'send'].filter(Boolean);

// Вибрана вручну мова головна, далі мова за країною, а без звʼязку мова браузера.
// Поки країна невідома, сторінка схована (style.css), щоб не блимнути чужою мовою.
// Сторінки uk/, ru/ та en/ мають свою мову: людина прийшла саме на неї.
const pageLang = document.documentElement.dataset.lang;
const place = await region();
const OPEN_LANGS = place.ru ? LANGS : LANGS.filter((lang) => lang !== 'ru');
if (pageLang && !OPEN_LANGS.includes(pageLang)) {
  location.replace(new URL(`${place.lang ?? 'uk'}/${location.search}`, ROOT));
  await new Promise(() => {}); // сторінка вже переходить на іншу мову
}
const chosen = pageLang ?? store.get('yc_ui');
let ui = OPEN_LANGS.includes(chosen) ? chosen : place.lang ?? browserLang(place.ru);
document.documentElement.classList.add('is-ready');
const draft = { templateId: 'months', shared: {}, edits: {}, ...store.get('yc_draft', {}) };
if (!TEMPLATE_IDS.includes(draft.templateId)) draft.templateId = 'months';
if (!draft.ownLang) delete draft.shared.lang; // чернетки з часів, коли мова листівки не йшла за мовою сайту
draft.ownLang = true;
let stage = 'intro';
let step = 'occasion';
let current = null;
let captcha = { id: null, token: '', failed: false };
let sending = false;
const mine = await loadShelf(); // свої персонажі, збережені в цьому браузері
let photo = mine.find((item) => item.id === store.get('yc_hero')) ?? null; // той, що стоїть у листівці
let timer = 0;

const t = (key) => UI[ui][key];
const fieldsOf = () => TEMPLATES[draft.templateId].fields;
const fieldNamed = (name) => fieldsOf().find((f) => f.name === name);
const cardLang = () => (OPEN_LANGS.includes(draft.shared.lang) ? draft.shared.lang : ui);

/** Готові фрази, які людина не міняла, переходять на мову листівки. Власний текст лишається як є. */
function inCardLang(field, text) {
  return inLang(draft.templateId, field.name, text, cardLang());
}

/** Правка користувача, інакше готовий текст мовою листівки. */
function valueOf(field) {
  if (field.name === 'lang') return cardLang();
  if (field.name === 'hero') {
    const saved = draft.edits[draft.templateId]?.hero ?? field.default;
    const hero = REPLACED_HEROES[saved] ?? saved;
    return CUSTOM_HEROES.includes(hero) ? photo?.kind ?? field.default : hero;
  }
  if (field.name === 'games') {
    // Чернетка з часів, коли гра була одна
    const old = draft.edits[draft.templateId]?.game;
    return draft.edits[draft.templateId]?.games ?? (field.values.includes(old) ? [old] : []);
  }
  if (field.type === 'riddles') return draft.edits[draft.templateId]?.riddles ?? [];
  const source = SHARED.includes(field.name) ? draft.shared : draft.edits[draft.templateId];
  // Чернетка могла зберегти квітку, якої вже немає
  if (field.type === 'flowers' && source?.[field.name]) {
    return source[field.name].map((id) => field.replaced[id] ?? id).filter((id) => field.values.includes(id));
  }
  if (field.replaced && field.type === 'enum' && source?.[field.name]) return field.replaced[source[field.name]] ?? source[field.name];
  if (typeof source?.[field.name] === 'string') return inCardLang(field, source[field.name]);
  return source?.[field.name] ?? CARD[cardLang()].defaults[draft.templateId][field.name] ?? CARD[cardLang()].shared[field.name] ?? field.default ?? (field.type === 'list' ? [] : '');
}

function setValue(name, value) {
  if (SHARED.includes(name)) draft.shared[name] = value;
  else (draft.edits[draft.templateId] ??= {})[name] = value;
  store.set('yc_draft', draft);
  if (name === 'hero') document.querySelector('[name="heroPlace"]')?.toggleAttribute('disabled', value === 'none');
}

function collect() {
  const payload = Object.fromEntries(fieldsOf().map((f) => [f.name, valueOf(f)]));
  if (payload.moments) payload.moments = Array.from({ length: heartsFor(payload.count || 1) }, (_, i) => payload.moments[i] ?? '');
  // Слово й загадки потрібні лише тоді, коли вибрано їхню гру
  if (!payload.games.includes('word')) payload.word = '';
  if (!payload.games.includes('riddles')) payload.riddles = [];
  return { templateId: draft.templateId, payload };
}

/* ---------- Прев'ю ---------- */
/** gates: які екрани перед листівкою показати. Під час набору тексту вони її не закривають. */
function paint({ still = false, openMoment, gates = still ? [] : ['cover', 'games'] } = {}) {
  clearTimeout(timer); // інакше відкладене перемальовування затре щойно відкритий перегляд
  paintStage();
  const card = collect();
  const p = card.payload;
  for (const f of fieldsOf()) {
    if (f.type === 'int' && !(p[f.name] >= f.min && p[f.name] <= f.max)) p[f.name] = f.default;
  }
  p.to ||= UI[p.lang].p_to;
  if (!/^[\p{L}\p{N}]{2,12}$/u.test(p.word)) p.word = '';
  p.riddles = p.riddles.filter((x) => x.q.trim() && x.answers.every((a) => a.trim())); // недописані загадки перегляд пропускає
  current?.destroy();
  current = renderCard($('preview'), card, {
    revealed: stage === 'final', still, openMoment, gates, photo: photo ?? undefined,
    onReveal: () => { stage = 'final'; paintStage(); },
  });
}

function paintStage() {
  for (const button of document.querySelectorAll('[data-stage-btn]')) {
    button.setAttribute('aria-pressed', String(button.dataset.stageBtn === stage));
  }
}

function paintSoon(options) {
  clearTimeout(timer);
  timer = setTimeout(() => paint({ still: true, ...options }), 120);
}

/* ---------- Марки ---------- */
function buildStamps() {
  $('stamps').setAttribute('aria-label', t('chooseTemplate'));
  $('stamps').replaceChildren(...TEMPLATE_IDS.map((id) => {
    const theme = TEMPLATES[id].fields.find((f) => f.name === 'theme').default;
    const input = el('input', { type: 'radio', name: 'template', value: id, checked: id === draft.templateId, onchange: () => choose(id) });
    return el('label', { class: 'stamp' }, input,
      el('span', { class: 'stamp__body' },
        el('span', { class: 'stamp__art', 'data-theme': theme }, el('img', { class: 'stamp__bg', src: backdropUrl(id, theme), alt: '' }), svg(ART[id]({ theme }))),
        el('span', { class: 'stamp__name', text: t(`t_${id}`) })),
      postmark());
  }));
}

const MARK = `<circle cx="45" cy="45" r="38"/><circle cx="45" cy="45" r="27"/><path d="M31 45 l9 10 l19 -21"/>
  <path d="M88 24 q8 -7 16 0 t16 0 t16 0 M90 38 q8 -7 16 0 t16 0 t16 0 M90 52 q8 -7 16 0 t16 0 t16 0 M88 66 q8 -7 16 0 t16 0 t16 0"/>`;
// Біла підкладка відділяє штамп від будь-якого малюнка під ним
const postmark = () => svg(`<svg class="postmark" viewBox="0 0 150 90" aria-hidden="true"><g class="postmark__halo">${MARK}</g><g>${MARK}</g></svg>`);

function choose(id) {
  draft.templateId = id;
  store.set('yc_draft', draft);
  stage = 'intro';
  $('error').textContent = '';
  buildForm();
  paintSteps();
  paint();
}

/* ---------- Форма ---------- */
function labelFor(name) {
  return UI[ui][`f_${name}_${draft.templateId}`] ?? t(`f_${name}`);
}

const stepOfField = (name) => stepsOf(draft.templateId).find((id) => STEP_FIELDS[id]?.includes(name)) ?? 'words';

function buildForm() {
  const own = stepsOf(draft.templateId).filter((id) => id !== 'occasion' && id !== 'send');
  $('panels').replaceChildren(...own.map((id) =>
    el('section', { class: 'step', 'data-step': id, 'aria-labelledby': `step-${id}`, hidden: id !== step },
      el('h2', { id: `step-${id}`, tabindex: '-1', text: t(`step_${id}`) }),
      UI[ui][`lead_${id}`] && el('p', { class: 'fields__lead', text: t(`lead_${id}`) }),
      el('div', { class: 'fields' }, ...fieldsOf().filter((f) => stepOfField(f.name) === id).map(buildField)))));
}

/* ---------- Кроки ---------- */
function paintSteps() {
  const ids = stepsOf(draft.templateId);
  const at = ids.indexOf(step);
  $('steps').setAttribute('aria-label', t('stepsLabel'));
  $('steps').replaceChildren(...ids.map((id, i) =>
    el('li', { class: i < at ? 'is-done' : '' },
      el('button', { type: 'button', 'aria-current': id === step && 'step', title: t(`step_${id}`), onclick: () => goTo(id) },
        el('span', { class: 'steps__n', text: String(i + 1) }), el('span', { class: 'steps__name', text: t(`step_${id}`) })))));
  for (const panel of document.querySelectorAll('.step')) panel.hidden = panel.dataset.step !== step;
  $('form').classList.toggle('sheet--bare', step === 'occasion');
  $('intro').hidden = $('about').hidden = step !== 'occasion';
  $('back').hidden = $('dock-back').hidden = at === 0;
  paintLimit();
}

function showStep(id, { focus = true } = {}) {
  step = id;
  try { sessionStorage.setItem('yc_step', id); } catch { /* приватний режим */ }
  $('error').textContent = '';
  paintSteps();
  if (id === 'send' && captcha.id === null) renderCaptcha();
  if (id === 'send') refreshLimit();
  stage = id === 'bouquet' ? 'final' : 'intro';
  // Наприкінці перегляд показує все так, як побачить отримувач
  if (id === 'send') paint();
  else paint({ still: true, gates: id === 'surprise' ? ['cover'] : [] });
  if (!focus) return;
  scrollTo({ top: 0 });
  $(`step-${id}`).focus({ preventScroll: true });
}

/** Уперед лише через перевірку кожного кроку, назад завжди вільно. */
function goTo(id) {
  const ids = stepsOf(draft.templateId);
  const checked = validateCard(collect());
  for (const passed of ids.slice(ids.indexOf(step), Math.max(0, ids.indexOf(id)))) {
    const errors = checked.ok ? [] : checked.errors.filter((e) => stepOfField(e.field) === passed);
    if (errors.length) {
      if (passed !== step) showStep(passed);
      return showFieldErrors(errors);
    }
  }
  showStep(id);
}

function move(by) {
  const ids = stepsOf(draft.templateId);
  goTo(ids[Math.max(0, Math.min(ids.length - 1, ids.indexOf(step) + by))]);
}

function buildField(field) {
  const id = `f-${field.name}`;
  const hintText = UI[ui][`h_${field.name}_${draft.templateId}`] ?? UI[ui][`h_${field.name}`];
  const hint = hintText && el('p', { class: 'field__hint', id: `${id}-hint`, text: hintText });
  const error = el('p', { class: 'field__error', id: `${id}-error` });
  const describedby = `${hint ? `${id}-hint ` : ''}${id}-error`;
  const wrap = (tag, control, extra) =>
    el(tag, { class: `field field--${field.name}`, 'data-field': field.name, ...extra }, ...control, hint, error);

  if (field.name === 'heroPlace') return wrap('div', [buildSwap(field)], {});
  if (field.type === 'enum') return wrap('div', buildChoice(field), { role: 'radiogroup', 'aria-label': labelFor(field.name), hidden: field.name === 'typingSpeed' && valueOf(fieldNamed('typing')) === 'none' });
  if (field.type === 'flowers') return wrap('div', buildBouquet(field), {});
  if (field.type === 'list') return wrap('div', buildMoments(field, id), {});
  if (field.type === 'set') return wrap('div', buildGames(field), { role: 'group', 'aria-label': labelFor(field.name) });
  if (field.type === 'riddles') return wrap('div', buildRiddles(field), { hidden: !valueOf(gamesField()).includes('riddles') });

  const label = el('label', { class: 'field__label', for: id, text: labelFor(field.name) });
  if (field.name === 'from') label.append(el('span', { class: 'field__optional', text: t('optional') }));
  const props = { id, 'aria-describedby': describedby, 'aria-required': field.required && 'true', autocomplete: 'off', placeholder: UI[ui][`p_${field.name}`] };
  let control;
  let counter;

  if (field.type === 'int') {
    control = el('input', { ...props, type: 'number', inputmode: 'numeric', min: field.min, max: field.max });
    control.addEventListener('input', () => {
      setValue(field.name, control.value === '' ? null : Number(control.value));
      if (field.name === 'count') refreshMoments();
      edited(field);
    });
  } else {
    control = field.type === 'multiline' ? el('textarea', { ...props, rows: 5 }) : el('input', { ...props, type: 'text' });
    counter = el('span', { class: 'field__count' });
    const count = () => {
      const used = lengthOf(control.value);
      counter.textContent = `${used}/${field.max}`;
      counter.hidden = used < field.max * 0.7;
      counter.classList.toggle('is-over', used > field.max);
    };
    control.addEventListener('input', () => { setValue(field.name, control.value); count(); edited(field); });
    label.append(counter);
    queueMicrotask(count);
  }
  control.value = valueOf(field);
  control.addEventListener('focus', () => showStageFor(field.name));
  return wrap('div', [label, buildPhrases(field, control), control].filter(Boolean), { hidden: field.name === 'word' && !valueOf(gamesField()).includes('word') });
}

/** Готові фрази мовою листівки: дотик підставляє текст, далі його можна правити. */
function buildPhrases(field, control) {
  const phrases = CARD[cardLang()].phrases[field.name === 'message' ? draft.templateId : field.name];
  if (!phrases) return null;
  return el('div', { class: 'phrases', role: 'group', 'aria-label': t('phrases') }, ...phrases.map((phrase) =>
    el('button', {
      class: 'phrase', type: 'button', lang: cardLang(), text: phrase,
      onclick: () => {
        control.value = phrase;
        showStageFor(field.name);
        control.dispatchEvent(new Event('input'));
      },
    })));
}

/* Персонажі: «нікого», своя картинка, далі готові */
function buildHeroes(field) {
  const now = valueOf(field);
  const option = (value, src, item) => {
    const name = t(`hero_${value}`);
    const label = el('label', { class: 'option option--hero', title: name },
      el('input', {
        type: 'radio', name: 'r-hero', value, checked: value === now && (!item || item === photo),
        onchange: () => {
          if (item) { photo = item; store.set('yc_hero', item.id); }
          setValue('hero', value);
          clearError('hero');
          if (item) { refreshHeroes(field); document.querySelector('[name="r-hero"]:checked')?.focus({ preventScroll: true }); }
          paint({ still: true });
        },
      }),
      el('span', { class: 'option__face' }, src
        ? el('img', { src, alt: name, width: 320, height: 320, loading: 'lazy' })
        : el('span', { class: 'option__none', text: name })));
    if (!item) return label;
    return el('div', { class: 'own-hero' }, label, el('button', { class: 'own-hero__drop', type: 'button', title: t('removeHero'), 'aria-label': t('removeHero'), onclick: () => dropHero(field, item) },
      svg('<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 2 L10 10 M10 2 L2 10"/></svg>')));
  };
  const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,image/avif,video/mp4', multiple: true, onchange: () => pickPhoto(field, [...file.files], file) });
  const cut = photo?.plain && CUSTOM_HEROES.includes(now) && el('label', { class: 'cut' },
    el('input', { type: 'checkbox', checked: photo.cut, onchange: (e) => pickPhoto(field, [photo.file], null, e.target.checked) }), t('cutBackground'));
  const upload = el('label', { class: 'option option--hero option--upload' }, file,
    el('span', { class: 'option__face' },
      svg('<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 16 V5 M7 9.5 L12 4.5 L17 9.5 M4.5 15.5 V19.5 H19.5 V15.5"/></svg>'),
      el('span', { class: 'option__none', text: t(mine.length ? 'uploadOther' : 'upload') })));
  const ready = field.values.filter((v) => v !== 'none' && !CUSTOM_HEROES.includes(v)).map((v) => option(v, heroUrl(v)));
  return [el('span', { class: 'field__label', 'aria-hidden': 'true', text: labelFor('hero') }),
    el('div', { class: 'options' }, option('none'), upload, ...mine.map((item) => option(item.kind, item.poster, item)), ...ready), cut].filter(Boolean);
}

/** Перемикач: персонаж заступає звіра з листівки або стоїть поруч і говорить її слова. */
function buildSwap(field) {
  return el('label', { class: 'switch' }, t('swapHero'),
    el('input', {
      type: 'checkbox', role: 'switch', name: field.name, 'aria-describedby': `f-${field.name}-hint`,
      checked: valueOf(field) === 'scene', disabled: valueOf(fieldNamed('hero')) === 'none',
      onchange: (e) => { setValue(field.name, e.target.checked ? 'scene' : 'beside'); paint({ still: true }); },
    }));
}

async function pickPhoto(field, files, input, cut = true) {
  clearError('hero');
  for (const file of files) {
    const again = files.length === 1 && photo?.file === file; // та сама картинка, лише з фоном чи без нього
    if (!again && mine.length >= SHELF_MAX) {
      input.value = '';
      refreshHeroes(field);
      return showHeroNote(fill(t('shelfFull'), { n: SHELF_MAX }));
    }
    let next;
    try {
      next = await preparePhoto(file, cut);
    } catch (err) {
      if (input) input.value = '';
      refreshHeroes(field);
      return showFieldErrors([{ field: 'hero', code: err.message === 'too_heavy' ? 'too_heavy' : 'bad_image' }], false);
    }
    next.id = await putOnShelf({ ...next, id: again ? photo.id : undefined });
    if (again) {
      dropUrls(photo);
      mine[mine.indexOf(photo)] = next;
    } else mine.unshift(next);
    photo = next;
    store.set('yc_hero', next.id);
    setValue('hero', photo.kind);
  }
  refreshHeroes(field);
  document.querySelector('[name="r-hero"]:checked')?.focus({ preventScroll: true });
  paint({ still: true });
}

function showHeroNote(text) {
  const box = document.querySelector('[data-field="hero"]');
  box.classList.add('has-error');
  box.querySelector('.field__error').textContent = text;
}

function refreshHeroes(field) {
  document.querySelector('[data-field="hero"]')?.replaceWith(buildField(field));
}

const dropUrls = ({ url, poster }) => [url, poster].forEach((x) => URL.revokeObjectURL(x));

function dropHero(field, item) {
  mine.splice(mine.indexOf(item), 1);
  takeOffShelf(item.id);
  if (photo === item) {
    if (CUSTOM_HEROES.includes(valueOf(field))) setValue('hero', 'none');
    photo = null;
  }
  dropUrls(item);
  refreshHeroes(field);
  document.querySelector('[name="r-hero"]:checked')?.focus({ preventScroll: true });
  paint({ still: true });
}

function buildChoice(field) {
  if (field.name === 'hero') return buildHeroes(field);
  const names = { lang: (v) => LANG_FULL[v], theme: (v) => t(`theme_${v}`), effect: (v) => t(`effect_${v}`), unit: (v) => t(`unit_${v}`), motion: (v) => t(`motion_${v}`), typing: (v) => t(`typing_${v}`), typingSpeed: (v) => t(`typingSpeed_${v}`), vase: (v) => t(`vase_${v}`), greens: (v) => t(`greens_${v}`) };
  const options = (field.name === 'lang' ? OPEN_LANGS : field.values).map((value) => {
    const input = el('input', {
      type: 'radio', name: `r-${field.name}`, value, checked: value === valueOf(field),
      onchange: () => {
        setValue(field.name, value);
        if (field.name === 'lang') buildForm(); // готові тексти міняють мову
        if (field.name === 'lang') $('panels').querySelector(`[name="r-lang"][value="${value}"]`).focus();
        if (field.name === 'theme') document.querySelectorAll('.option--bouquet .option__face, .stepper').forEach((n) => { n.dataset.theme = value; });
        if (field.name === 'vase' || field.name === 'greens') { stage = 'final'; $('panels').querySelector('[data-field="bouquet"]').replaceWith(buildField(fieldsOf().find((f) => f.name === 'bouquet'))); }
        const typed = field.name.startsWith('typing');
        if (field.name === 'typing') $('panels').querySelector('[data-field="typingSpeed"]').hidden = value === 'none';
        if (typed) stage = 'final'; // лист видно лише у фіналі
        paint({ still: !typed && !['effect', 'motion'].includes(field.name) });
      },
    });
    const icon = field.name === 'effect' && SPRITES[value]?.[0];
    const swatch = icon
      ? el('img', { class: 'option__icon', src: spriteUrl(icon), alt: '', width: 128, height: 128 })
      : field.name === 'theme' && el('span', { class: 'swatch', 'data-theme': value, 'aria-hidden': 'true' });
    if (field.name === 'vase') {
      return el('label', { class: 'option option--bouquet' }, input,
        el('span', { class: 'option__face', 'data-theme': valueOf(fieldsOf().find((f) => f.name === 'theme')) }, svg(bouquetArt({ bouquet: [], vase: value, greens: 'leaves' })), el('span', { text: t(`vase_${value}`) })));
    }
    return el('label', { class: 'option' }, input, el('span', { class: 'option__face' }, swatch, el('span', { text: names[field.name](value) })));
  });
  return [el('span', { class: 'field__label', 'aria-hidden': 'true', text: labelFor(field.name) }), el('div', { class: 'options' }, ...options)];
}

/* Букет: готовий або складений поштучно. Парну кількість не дарують, тож далі з нею не пройти. */
function buildBouquet(field) {
  const list = () => valueOf(field);
  const same = (a, b) => a.length === b.length && a.every((id, i) => id === b[i]);
  const theme = valueOf(fieldsOf().find((f) => f.name === 'theme'));
  const status = el('p', { class: 'bouquet__status', role: 'status' });

  const refresh = () => {
    const now = list();
    presets.forEach(({ input, id }) => { input.checked = same(now, BOUQUETS[id]); });
    steppers.forEach(({ id, less, more, count }) => {
      const n = now.filter((x) => x === id).length;
      count.textContent = String(n);
      less.disabled = n === 0;
      more.disabled = now.length >= field.maxItems;
    });
    const bad = now.length % 2 === 0;
    status.classList.toggle('is-bad', bad);
    status.textContent = fill(t(!now.length ? 'bouquetEmpty' : bad ? 'e_even' : now.length === field.maxItems ? 'bouquetFull' : 'bouquetOk'), { n: now.length });
  };
  const change = (next) => {
    setValue(field.name, next);
    clearError(field.name);
    refresh();
    stage = 'final';
    paint({ still: true });
  };

  const presets = Object.entries(BOUQUETS).map(([id, flowers]) => {
    const input = el('input', { type: 'radio', name: 'r-bouquet', value: id, onchange: () => change([...flowers]) });
    return { id, input, node: el('label', { class: 'option option--bouquet' }, input,
      el('span', { class: 'option__face', 'data-theme': theme }, svg(bouquetArt({ bouquet: flowers, vase: valueOf(fieldNamed('vase')), greens: valueOf(fieldNamed('greens')) })), el('span', { text: t(`bouquet_${id}`) }))) };
  });
  const steppers = FLOWERS.map((id) => {
    const name = t(`flower_${id}`);
    const sign = (text, label, onclick) => el('button', { class: 'stepper__btn', type: 'button', 'aria-label': `${label}: ${name}`, text, onclick });
    const less = sign('−', t('less'), () => { const now = [...list()]; now.splice(now.lastIndexOf(id), 1); change(now); });
    const more = sign('+', t('more'), () => change([...list(), id]));
    const count = el('span', { class: 'stepper__n' });
    return { id, less, more, count, node: el('li', { class: 'stepper', 'data-theme': theme }, svg(flowerArt(id)), el('span', { class: 'stepper__name', text: name }), less, count, more) };
  });
  refresh();
  return [
    el('span', { class: 'field__label', id: 'bouquet-ready', text: t('bouquetReady') }),
    el('div', { class: 'options', role: 'radiogroup', 'aria-labelledby': 'bouquet-ready' }, ...presets.map((x) => x.node)),
    el('span', { class: 'field__label field__label--next', id: 'bouquet-own', text: t('bouquetOwn') }),
    status,
    el('ul', { class: 'steppers', 'aria-labelledby': 'bouquet-own' }, ...steppers.map((x) => x.node)),
  ];
}

/* Міні-ігри: можна вибрати кілька, отримувач грає їх по черзі */
const gamesField = () => fieldNamed('games');

function buildGames(field) {
  const options = field.values.map((id) => {
    const input = el('input', {
      type: 'checkbox', name: 'r-games', value: id, checked: valueOf(field).includes(id),
      onchange: () => {
        const chosen = new Set(valueOf(field));
        if (input.checked) chosen.add(id); else chosen.delete(id);
        setValue(field.name, field.values.filter((x) => chosen.has(x)));
        if (id === 'riddles' && input.checked && !valueOf(riddlesField()).length) setValue('riddles', [emptyRiddle()]);
        if (id === 'riddles') refreshRiddles();
        if (id === 'word') document.querySelector('[data-field="word"]').hidden = !input.checked;
        clearError(id === 'riddles' ? 'riddles' : 'word');
        stage = 'intro';
        if (input.checked) paint({ gates: [id] });
        else paint({ still: true });
      },
    });
    return el('label', { class: 'option' }, input, el('span', { class: 'option__face' }, el('span', { text: t(`game_${id}`) })));
  });
  return [el('span', { class: 'field__label', 'aria-hidden': 'true', text: labelFor(field.name) }), el('div', { class: 'options' }, ...options)];
}

/* Загадки автора: від 1 до 5, у кожній 2–4 відповіді й підказка за бажанням */
const riddlesField = () => fieldNamed('riddles');
const emptyRiddle = () => ({ q: '', answers: ['', ''], right: 0, hint: '' });

function refreshRiddles() {
  document.querySelector('[data-field="riddles"]').replaceWith(buildField(riddlesField()));
}

function buildRiddles(field) {
  const list = () => valueOf(field);
  const save = (next, redraw) => {
    setValue(field.name, next);
    clearError(field.name);
    if (redraw) refreshRiddles();
    stage = 'intro';
    paintSoon({ gates: ['riddles'] });
  };
  const change = (at, part, redraw) => save(list().map((riddle, i) => (i === at ? { ...riddle, ...part } : riddle)), redraw);
  const line = (props, value, oninput) => {
    const input = el('input', { type: 'text', autocomplete: 'off', ...props, oninput: () => oninput(input.value) });
    input.value = value;
    return input;
  };
  const refocus = (selector) => document.querySelector(`[data-field="riddles"] ${selector}`)?.focus({ preventScroll: true });

  const counts = Array.from({ length: field.maxItems }, (_, i) => i + 1).map((n) =>
    el('label', { class: 'option option--number' },
      el('input', {
        type: 'radio', name: 'r-riddles', value: n, checked: n === list().length,
        onchange: () => {
          // Зайві загадки не губимо одразу: вони повернуться, якщо збільшити кількість знову
          spareRiddles = [...list().slice(n), ...spareRiddles];
          const more = Math.max(0, n - list().length);
          save([...list().slice(0, n), ...Array.from({ length: more }, () => spareRiddles.shift() ?? emptyRiddle())], true);
          refocus(`[name="r-riddles"][value="${n}"]`);
        },
      }),
      el('span', { class: 'option__face' }, el('span', { text: String(n) }))));

  const cards = list().map((riddle, at) => {
    const q = el('textarea', { id: `riddle-${at}`, rows: 2, maxlength: field.maxQuestion, oninput: () => change(at, { q: q.value }) });
    q.value = riddle.q;
    const answers = riddle.answers.map((answer, i) => el('li', { class: 'answer' },
      el('input', { class: 'answer__right', type: 'radio', name: `right-${at}`, checked: i === riddle.right, title: t('riddleRight'), 'aria-label': fill(t('riddleRightN'), { n: i + 1 }), onchange: () => change(at, { right: i }) }),
      line({ class: 'answer__text', maxlength: field.maxAnswer, placeholder: fill(t('riddleAnswer'), { n: i + 1 }), 'aria-label': fill(t('riddleAnswer'), { n: i + 1 }) }, answer,
        (text) => change(at, { answers: list()[at].answers.map((x, k) => (k === i ? text : x)) })),
      riddle.answers.length > field.answers[0] && el('button', {
        class: 'answer__del', type: 'button', text: '×', 'aria-label': fill(t('riddleDel'), { n: i + 1 }),
        onclick: () => {
          const now = list()[at];
          const right = now.right === i ? 0 : now.right - (now.right > i ? 1 : 0);
          change(at, { answers: now.answers.filter((_, k) => k !== i), right }, true);
          refocus(`.riddle-card:nth-child(${at + 1}) .answer:last-child .answer__text`);
        },
      })));
    return el('li', { class: 'riddle-card' },
      el('p', { class: 'riddle-card__title', text: fill(t('riddleN'), { n: at + 1 }) }),
      el('label', { class: 'field__label', for: `riddle-${at}`, text: t('riddleQ') }), q,
      el('p', { class: 'field__hint', text: t('riddleMark') }),
      el('ul', { class: 'answers', role: 'radiogroup', 'aria-label': t('riddleRight') }, ...answers),
      riddle.answers.length < field.answers[1] && el('button', {
        class: 'link-btn', type: 'button', text: t('riddleAdd'),
        onclick: () => { change(at, { answers: [...list()[at].answers, ''] }, true); refocus(`.riddle-card:nth-child(${at + 1}) .answer:last-child .answer__text`); },
      }),
      line({ class: 'riddle-card__hint', maxlength: field.maxHint, placeholder: t('riddleHint'), 'aria-label': t('riddleHint') }, riddle.hint, (hint) => change(at, { hint })));
  });
  return [
    el('span', { class: 'field__label', id: 'riddles-count', text: t('riddleCount') }),
    el('div', { class: 'options', role: 'radiogroup', 'aria-labelledby': 'riddles-count' }, ...counts),
    el('ol', { class: 'riddle-cards' }, ...cards),
  ];
}
let spareRiddles = [];

function buildMoments(field, id) {
  const count = fieldsOf().find((f) => f.name === 'count');
  const total = heartsFor(valueOf(count) || 1);
  const saved = valueOf(field);
  const rows = Array.from({ length: total }, (_, i) => {
    const input = el('input', {
      type: 'text', maxlength: field.max, autocomplete: 'off', placeholder: CARD[cardLang()].moments[i],
      'aria-label': fill(CARD[ui].heart, { n: i + 1 }),
      oninput: () => {
        const list = [...valueOf(field)];
        for (let k = list.length; k <= i; k++) list[k] = '';
        list[i] = input.value;
        setValue(field.name, list);
        clearError(field.name);
        stage = 'intro';
        paintSoon({ openMoment: i });
      },
      onfocus: () => { stage = 'intro'; paintSoon({ openMoment: i }); },
    });
    input.value = saved[i] ?? '';
    return el('li', {}, input);
  });
  return [el('span', { class: 'field__label', id: `${id}-label`, text: labelFor(field.name) }), el('ol', { class: 'moments', 'aria-labelledby': `${id}-label` }, ...rows)];
}

function refreshMoments() {
  const old = document.querySelector('[data-field="moments"]');
  old?.replaceWith(buildField(fieldsOf().find((f) => f.name === 'moments')));
}

function showStageFor(name) {
  if (COVER.includes(name)) {
    stage = 'intro';
    return paint({ still: true, gates: ['cover'] });
  }
  if (GAME_FIELDS.includes(name)) {
    stage = 'intro';
    return paint({ still: true, gates: [name] });
  }
  const wanted = FINAL_FIELDS.includes(name) ? 'final' : 'intro';
  // Новорічний лист видно лише без інею, тож там усі слова показуємо у фіналі
  const next = draft.templateId === 'newyear' ? 'final' : wanted;
  if (next === stage && !document.querySelector('#preview .gate')) return;
  stage = next;
  paint({ still: true });
}

function edited(field) {
  clearError(field.name);
  paintSoon(COVER.includes(field.name) ? { gates: ['cover'] } : GAME_FIELDS.includes(field.name) ? { gates: [field.name] } : {});
}

/* ---------- Помилки ---------- */
function clearError(name) {
  const box = document.querySelector(`[data-field="${name}"]`);
  box?.classList.remove('has-error');
  const text = box?.querySelector('.field__error');
  if (text) text.textContent = '';
  box?.querySelectorAll('[aria-invalid]').forEach((n) => n.removeAttribute('aria-invalid'));
}

function showFieldErrors(errors, submitting = true) {
  const target = stepOfField(errors[0].field);
  if (target !== step) showStep(target);
  for (const { field, code, at = 0 } of errors) {
    const box = document.querySelector(`[data-field="${field}"]`);
    if (!box) continue;
    box.classList.add('has-error');
    box.querySelector('.field__error').textContent = fill(UI[ui][`e_${code}`] ?? (code === 'type' ? t('e_required') : t('e_other')), { n: at + 1 });
    const place = box.querySelectorAll('.riddle-card')[at] ?? box;
    const inputs = [...place.querySelectorAll('input:not([type="radio"]):not(.riddle-card__hint), textarea')];
    (inputs.find((n) => !n.value.trim()) ?? inputs[0] ?? place.querySelector('input'))?.setAttribute('aria-invalid', 'true');
  }
  if (!submitting) return;
  (document.querySelector('.has-error [aria-invalid]') ?? document.querySelector('.has-error :is(input, textarea)'))?.focus();
}

const ERROR_TEXT = {
  rate_limited: 'e_rate_limited', captcha_failed: 'e_captcha_failed', captcha_unavailable: 'e_captcha_failed', network: 'e_network', storage_full: 'e_storage_full',
};

/* ---------- Капча ---------- */
function loadCaptcha() {
  window.onTurnstileReady = renderCaptcha;
  document.head.append(el('script', {
    src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileReady', async: true,
    onerror: () => { captcha.failed = true; },
  }));
}

/** Перевірка на бота потрібна лише на останньому кроці: раніше її не видно, а токен живе недовго. */
function renderCaptcha() {
  if (!window.turnstile) return;
  if (captcha.id !== null) window.turnstile.remove(captcha.id);
  captcha = { id: null, token: '', failed: false };
  if (step !== 'send') return;
  captcha = {
    token: '', failed: false,
    id: window.turnstile.render('#captcha', {
      sitekey: TURNSTILE_SITE_KEY, language: ui, theme: 'auto', size: 'flexible',
      callback: (token) => { captcha.token = token; captcha.failed = false; },
      'expired-callback': () => { captcha.token = ''; },
      'error-callback': () => { captcha.token = ''; captcha.failed = true; },
    }),
  };
}

function resetCaptcha() {
  captcha.token = '';
  if (captcha.id !== null) window.turnstile?.reset(captcha.id);
}

/* ---------- Створення ---------- */
const formatDate = (seconds, options) => new Intl.DateTimeFormat(ui, options).format(new Date(seconds * 1000));
const DATE = { day: 'numeric', month: 'long' };
const DATE_TIME = { ...DATE, hour: '2-digit', minute: '2-digit' };
/** Сторінка під мову й привід: у чаті посилання показує картинку саме цієї листівки. */
const linkTo = ({ id, templateId, lang }) => new URL(`${LANGS.includes(lang) ? lang : ui}/${templateId}?id=${encodeURIComponent(id)}`, ROOT).href;

// М'яка перевірка для зручності. Справжній ліміт рахує сервер.
const blockedUntil = () => {
  // Якщо ліміт змінили, старе обмеження в браузері більше не діє
  const { until, limit } = store.get('yc_day', {});
  return limit === GUEST_DAILY_LIMIT && until > Date.now() / 1000 ? until : 0;
};

function paintLimit() {
  const until = blockedUntil();
  for (const button of submits) {
    const last = step === 'send';
    button.disabled = last && sending; // памʼять браузера лише підказує про ліміт, рішення за сервером
    button.textContent = t(!last ? 'stepNext' : sending ? 'creating' : 'create');
  }
  $('limit').hidden = !until;
  $('limit').textContent = until ? fill(t('limitToday'), { when: formatDate(until, DATE_TIME) }) : '';
  $('note').textContent = until ? fill(t('limitToday'), { when: formatDate(until, DATE_TIME) }) : fill(t('guestNote'), { n: GUEST_DAILY_LIMIT });
}

/** Ліміт могли скинути раніше, ніж пам'ятає браузер: перепитуємо сервер. */
async function refreshLimit() {
  if (!blockedUntil()) return;
  try {
    const { remaining, resetAt } = await getLimit();
    store.set('yc_day', remaining ? {} : { until: resetAt, limit: GUEST_DAILY_LIMIT });
    paintLimit();
  } catch { /* сервер скаже про ліміт під час створення */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshLimit(); });

const submits = [$('submit'), $('dock-submit')];

function showError(key) {
  $('error').textContent = t(key);
  $('error').scrollIntoView({ block: 'center' });
}

async function submit(event) {
  event.preventDefault();
  if (step !== 'send') return move(1);
  if (sending) return; // навіть коли браузер пам'ятає про ліміт: його могли вже скинути
  $('error').textContent = '';
  fieldsOf().forEach((f) => clearError(f.name));

  const checked = validateCard(collect());
  if (!checked.ok) return showFieldErrors(checked.errors);
  if (!captcha.token) {
    return showError(captcha.failed || !window.turnstile ? 'e_captcha_load' : 'e_captcha_wait');
  }

  sending = true;
  paintLimit();
  try {
    const { templateId, payload } = checked.value;
    const result = await createCard(templateId, payload, captcha.token, CUSTOM_HEROES.includes(payload.hero) ? photo.blob : null);
    const cards = store.get('yc_cards', []);
    store.set('yc_cards', [{ id: result.id, key: result.key, templateId, lang: payload.lang, to: payload.to, hero: payload.hero, expiresAt: result.expiresAt }, ...cards].slice(0, 30));
    store.set('yc_day', result.remaining === 0 ? { until: result.resetAt, limit: GUEST_DAILY_LIMIT } : {});
    paintMine();
    showDone({ ...result, templateId, lang: payload.lang, to: payload.to, hero: payload.hero, photoUrl: photo?.poster });
  } catch (err) {
    if (err.code === 'daily_limit') {
      store.set('yc_day', { until: err.details.resetAt, limit: GUEST_DAILY_LIMIT });
      $('note').scrollIntoView({ block: 'center' });
    }
    else if (err.code === 'validation') showFieldErrors(err.details.fields);
    else showError(ERROR_TEXT[err.code] ?? 'e_server');
  } finally {
    sending = false;
    paintLimit();
    resetCaptcha(); // токен Turnstile одноразовий
  }
}

/* ---------- Готово: посилання і QR ---------- */
let qr = null;

function paintQr(style) {
  const draw = (id) => {
    qr.style = id;
    $('done-qr').classList.toggle('done__qr--clear', id === 'clear');
    $('done-qr-note').hidden = id !== 'clear';
    drawQr($('done-qr'), { ...qr, caption: t('qrScan') });
  };
  draw(style);
  $('done-styles').replaceChildren(...Object.keys(QR_STYLES).map((id) =>
    el('label', { class: 'qr-style', title: t(`qr_${id}`) },
      el('input', { type: 'radio', name: 'qr-style', value: id, checked: id === style, 'aria-label': t(`qr_${id}`), onchange: () => draw(id) }),
      el('span', { class: 'qr-style__dot', 'data-qr': id }))));
}

const COVERS = ['photo', 'chibi', 'pepper', 'kiki', 'saffron', 'coriander', 'magmah', ...LIVE_HEROES]; // квадратні: у QR заповнюють коло

function showDone({ id, expiresAt, templateId, lang, to, hero: saved = 'none', photoUrl }) {
  const hero = REPLACED_HEROES[saved] ?? saved;
  const url = linkTo({ id, templateId, lang });
  const custom = CUSTOM_HEROES.includes(hero);
  qr = { url, name: to, cover: COVERS.includes(hero), hero: custom && photoUrl ? photoUrl : custom || hero === 'none' ? spriteUrl('love_letter') : heroUrl(hero) };
  paintQr(STYLE_FOR[templateId]);
  $('done-text').textContent = expiresAt === null ? t('doneForever') : fill(t('doneText'), { date: formatDate(expiresAt, DATE) });
  $('done-link').value = url;
  $('done-open').href = url;
  $('done-copy').textContent = t('copy');
  $('done-share').hidden = !navigator.share;
  $('done').showModal();
}

async function copyLink() {
  const input = $('done-link');
  try {
    await navigator.clipboard.writeText(input.value);
  } catch {
    input.select();
    if (!document.execCommand('copy')) return;
  }
  $('done-copy').textContent = t('copied');
}

const isAlive = (c) => c.expiresAt === null || c.expiresAt > Date.now() / 1000; // null: безстрокова
let views = {}; // скільки разів відкрили мої листівки
let viewsAt = 0;

async function refreshViews() {
  const cards = store.get('yc_cards', []).filter((c) => c.key && isAlive(c)).slice(0, 100);
  if (!cards.length || Date.now() - viewsAt < 60000) return;
  viewsAt = Date.now();
  let expires;
  try {
    ({ views, expires } = await getViews(cards));
  } catch {
    return; // без звʼязку список працює і без лічильника
  }
  // Строк могли змінити в адмінці
  const saved = store.get('yc_cards', []);
  const moved = saved.filter((c) => c.id in expires && c.expiresAt !== expires[c.id]);
  if (moved.length) {
    for (const c of moved) c.expiresAt = expires[c.id];
    store.set('yc_cards', saved);
    if (!document.querySelector('.mine__ask')) paintMine();
  }
  for (const [id, n] of Object.entries(views)) {
    const cell = document.querySelector(`#mine-list [data-views="${id}"]`);
    if (cell) { cell.textContent = fill(t('views'), { n }); cell.hidden = false; }
  }
}

function paintMine() {
  const cards = store.get('yc_cards', []).filter(isAlive);
  $('mine').hidden = cards.length === 0;
  $('mine-list').replaceChildren(...cards.map((c) => {
    const row = el('li', {});
    const usual = () => row.replaceChildren(
      el('a', { href: linkTo(c), text: `${t(`t_${c.templateId}`)}: ${c.to}` }),
      el('span', { text: c.expiresAt === null ? t('forever') : fill(t('until'), { date: formatDate(c.expiresAt, DATE) }) }),
      el('span', { 'data-views': c.id, hidden: !(c.id in views), text: fill(t('views'), { n: views[c.id] ?? 0 }) }),
      el('button', { class: 'link-btn', type: 'button', text: t('showLink'), onclick: () => showDone(c) }),
      // У листівок, створених раніше, ключа немає: їх можна лише прибрати з цього списку
      c.key
        ? el('button', { class: 'link-btn link-btn--danger', type: 'button', text: t('remove'), onclick: () => ask(row, c, usual) })
        : el('button', { class: 'link-btn', type: 'button', text: t('unlist'), onclick: () => { store.set('yc_cards', store.get('yc_cards', []).filter((x) => x.id !== c.id)); paintMine(); } }));
    usual();
    return row;
  }));
}

function ask(row, card, cancel) {
  const problem = el('p', { class: 'field__error', role: 'alert' });
  const yes = el('button', {
    class: 'btn btn--small', type: 'button', text: t('removeYes'),
    onclick: async () => {
      yes.disabled = no.disabled = true;
      try {
        await deleteCard(card.id, card.key);
      } catch (err) {
        if (err.code !== 'not_found') { // not_found: її вже немає, лишилось прибрати зі списку
          problem.textContent = t(ERROR_TEXT[err.code] ?? 'e_remove');
          yes.disabled = no.disabled = false;
          return;
        }
      }
      store.set('yc_cards', store.get('yc_cards', []).filter((c) => c.id !== card.id));
      paintMine();
      $('mine-title').focus({ preventScroll: true });
    },
  });
  const no = el('button', {
    class: 'btn btn--plain btn--small', type: 'button', text: t('removeNo'),
    onclick: () => { cancel(); row.querySelector('.link-btn--danger').focus({ preventScroll: true }); },
  });
  row.replaceChildren(el('p', { class: 'mine__ask', text: fill(t('removeAsk'), { name: card.to }) }), yes, no, problem);
  no.focus({ preventScroll: true });
}

/* ---------- Мова сайту ---------- */
function buildLangs() {
  $('ui-langs').setAttribute('aria-label', t('langLabel'));
  $('ui-langs').replaceChildren(...OPEN_LANGS.map((lang) =>
    el('button', { type: 'button', lang, title: LANG_FULL[lang], 'aria-pressed': String(lang === ui), text: LANG_NAMES[lang], onclick: () => setUi(lang) })));
}

function setUi(lang) {
  ui = lang;
  delete draft.shared.lang; // листівка йде за мовою сайту, доки її не вибрали окремо
  store.set('yc_draft', draft);
  store.set('yc_ui', lang);
  if (pageLang) history.replaceState(null, '', new URL(`${lang}/`, ROOT));
  paintUi();
  $('ui-langs').querySelector(`[lang="${lang}"]`).focus();
  renderCaptcha();
}

function paintUi() {
  document.documentElement.lang = ui;
  document.title = t('pageTitle');
  for (const node of document.querySelectorAll('[data-t]')) node.textContent = t(node.dataset.t);
  $('stage').setAttribute('aria-label', t('stageLabel'));
  $('done-link').setAttribute('aria-label', t('linkLabel'));
  $('done-close').setAttribute('aria-label', t('close'));
  $('done-qr').setAttribute('aria-label', t('qrLabel'));
  $('done-styles').setAttribute('aria-label', t('qrStyle'));
  $('dock-back').setAttribute('aria-label', t('stepBack'));
  $('privacy').href = new URL(`${ui}/privacy`, ROOT).href;
  $('kinds').replaceChildren(...TEMPLATE_IDS.map((id) => el('li', {}, el('a', { href: new URL(`${ui}/${SLUG[ui][id]}`, ROOT).href, text: t(`t_${id}`) }))));
  $('error').textContent = '';
  buildLangs();
  buildStamps();
  buildForm();
  paintMine();
  refreshViews();
  showStep(step, { focus: false });
}

/* На телефоні перегляд лежить під полями, кнопка внизу веде до нього */
$('preview-open').addEventListener('click', () => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('preview-panel').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
});

/* Аватарка автора береться з GitHub, тому оновлюється сама. Якщо він не відповів, показуємо збережену копію */
const face = $('author-photo');
const spareFace = () => { face.src = new URL('assets/author.webp', ROOT).href; };
if (face.complete && !face.naturalWidth) spareFace();
else face.addEventListener('error', spareFace, { once: true });

$('form').addEventListener('submit', submit);
$('back').addEventListener('click', () => move(-1));
$('dock-back').addEventListener('click', () => move(-1));
$('stage').addEventListener('click', (e) => {
  const next = e.target.closest('[data-stage-btn]')?.dataset.stageBtn;
  if (!next) return;
  stage = next;
  paint();
});
$('done-copy').addEventListener('click', copyLink);
$('done-share').addEventListener('click', () => navigator.share({ url: $('done-link').value }).catch(() => {}));
$('done-qr-save').addEventListener('click', () => {
  const url = $('done-link').value;
  saveCanvas($('done-qr'), `yourcards-${new URL(url).searchParams.get('id')}.png`);
});
$('done-close').addEventListener('click', () => $('done').close());

// Після випадкового оновлення сторінки повертаємось на той самий крок
try {
  const saved = sessionStorage.getItem('yc_step');
  if (stepsOf(draft.templateId).includes(saved)) step = saved;
} catch { /* приватний режим */ }

// Зі сторінки за приводом (?t=birthday) одразу до справи, разом із вибраним там текстом
const wanted = new URLSearchParams(location.search).get('t');
if (TEMPLATE_IDS.includes(wanted)) {
  draft.templateId = wanted;
  step = stepsOf(wanted)[1];
  try {
    const wish = sessionStorage.getItem('yc_wish');
    if (wish) { setValue('message', wish); step = 'words'; }
    sessionStorage.removeItem('yc_wish');
  } catch { /* приватний режим */ }
  store.set('yc_draft', draft);
  history.replaceState(null, '', location.pathname);
}
paintUi();
loadCaptcha();
refreshLimit();
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshViews(); });
