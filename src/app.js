// Конструктор: вибір марки, форма, живе прев'ю, створення посилання.
import { CUSTOM_HEROES, TEMPLATES, TEMPLATE_IDS, LANGS, heartsFor } from '../assets/templates.js';
import { ART } from '../assets/art.js';
import { GUEST_DAILY_LIMIT, TURNSTILE_SITE_KEY } from './config.js';
import { createCard } from './db.js';
import { heroUrl, renderCard } from './card.js';
import { SPRITES, spriteUrl } from './effects.js';
import { validateCard, lengthOf } from './validate.js';
import { CARD, UI, LANG_FULL, LANG_NAMES, browserLang, fill } from './i18n.js';
import { el, svg } from './dom.js';
import { preparePhoto } from './photo.js';
import { QR_STYLES, STYLE_FOR, drawQr, saveCanvas } from './qr.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* приватний режим */ }
  },
};

const LOOK = ['lang', 'theme', 'hero', 'effect', 'motion', 'game'];
const SHARED = ['to', 'from', 'lang']; // спільні для всіх шаблонів
const COVER = ['cover', 'coverYes', 'coverNo'];
const FINAL_FIELDS = ['message', 'from']; // видно лише у фіналі

let ui = LANGS.includes(store.get('yc_ui')) ? store.get('yc_ui') : browserLang();
const draft = { templateId: 'months', shared: {}, edits: {}, ...store.get('yc_draft', {}) };
if (!TEMPLATE_IDS.includes(draft.templateId)) draft.templateId = 'months';
let stage = 'intro';
let current = null;
let captcha = { id: null, token: '', failed: false };
let sending = false;
let photo = null; // своя картинка живе лише до перезавантаження сторінки
let timer = 0;

const t = (key) => UI[ui][key];
const fieldsOf = () => TEMPLATES[draft.templateId].fields;
const cardLang = () => (LANGS.includes(draft.shared.lang) ? draft.shared.lang : ui);

/** Правка користувача, інакше готовий текст мовою листівки. */
function valueOf(field) {
  if (field.name === 'lang') return cardLang();
  if (field.name === 'hero') {
    const hero = draft.edits[draft.templateId]?.hero ?? field.default;
    return CUSTOM_HEROES.includes(hero) ? photo?.kind ?? field.default : hero;
  }
  const source = SHARED.includes(field.name) ? draft.shared : draft.edits[draft.templateId];
  return source?.[field.name] ?? CARD[cardLang()].defaults[draft.templateId][field.name] ?? CARD[cardLang()].shared[field.name] ?? field.default ?? (field.type === 'list' ? [] : '');
}

function setValue(name, value) {
  if (SHARED.includes(name)) draft.shared[name] = value;
  else (draft.edits[draft.templateId] ??= {})[name] = value;
  store.set('yc_draft', draft);
}

function collect() {
  const payload = Object.fromEntries(fieldsOf().map((f) => [f.name, valueOf(f)]));
  if (payload.moments) payload.moments = Array.from({ length: heartsFor(payload.count || 1) }, (_, i) => payload.moments[i] ?? '');
  return { templateId: draft.templateId, payload };
}

/* ---------- Прев'ю ---------- */
/** gates: які екрани перед листівкою показати. Під час набору тексту вони її не закривають. */
function paint({ still = false, openMoment, gates = still ? [] : ['cover', 'game'] } = {}) {
  clearTimeout(timer); // інакше відкладене перемальовування затре щойно відкритий перегляд
  paintStage();
  // На телефоні прев'ю сховане, поки його не відкриють: не малюємо даремно
  if (!$('preview').getClientRects().length) {
    current?.destroy();
    current = null;
    return;
  }
  const card = collect();
  const p = card.payload;
  for (const f of fieldsOf()) {
    if (f.type === 'int' && !(p[f.name] >= f.min && p[f.name] <= f.max)) p[f.name] = f.default;
  }
  p.to ||= UI[p.lang].p_to;
  current?.destroy();
  current = renderCard($('preview'), card, {
    revealed: stage === 'final', still, openMoment, gates, photoUrl: photo?.url,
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
        el('span', { class: 'stamp__art', 'data-theme': theme }, svg(ART[id]())),
        el('span', { class: 'stamp__name', text: t(`t_${id}`) })),
      postmark());
  }));
}

const postmark = () => svg(`<svg class="postmark" viewBox="0 0 150 90" aria-hidden="true">
  <circle cx="45" cy="45" r="38"/><circle cx="45" cy="45" r="27"/><path d="M31 45 l9 10 l19 -21"/>
  <path d="M88 24 q8 -7 16 0 t16 0 t16 0 M90 38 q8 -7 16 0 t16 0 t16 0 M90 52 q8 -7 16 0 t16 0 t16 0 M88 66 q8 -7 16 0 t16 0 t16 0"/></svg>`);

function choose(id) {
  draft.templateId = id;
  store.set('yc_draft', draft);
  stage = 'intro';
  $('error').textContent = '';
  buildForm();
  paint();
}

/* ---------- Форма ---------- */
function labelFor(name) {
  return UI[ui][`f_${name}_${draft.templateId}`] ?? t(`f_${name}`);
}

function buildForm() {
  const words = [];
  const look = [];
  const cover = [];
  for (const field of fieldsOf()) {
    (LOOK.includes(field.name) ? look : COVER.includes(field.name) ? cover : words).push(buildField(field));
  }
  $('fields-cover').replaceChildren(...cover);
  $('fields-words').replaceChildren(...words);
  $('fields-look').replaceChildren(...look);
}

function buildField(field) {
  const id = `f-${field.name}`;
  const hintText = UI[ui][`h_${field.name}_${draft.templateId}`] ?? UI[ui][`h_${field.name}`];
  const hint = hintText && el('p', { class: 'field__hint', id: `${id}-hint`, text: hintText });
  const error = el('p', { class: 'field__error', id: `${id}-error` });
  const describedby = `${hint ? `${id}-hint ` : ''}${id}-error`;
  const wrap = (tag, control, extra) =>
    el(tag, { class: `field field--${field.name}`, 'data-field': field.name, ...extra }, ...control, hint, error);

  if (field.type === 'enum') return wrap('div', buildChoice(field), { role: 'radiogroup', 'aria-label': labelFor(field.name) });
  if (field.type === 'list') return wrap('div', buildMoments(field, id), {});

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
  return wrap('div', [label, buildPhrases(field, control), control].filter(Boolean));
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
  const option = (value, src) => {
    const name = t(`hero_${value}`);
    return el('label', { class: 'option option--hero', title: name },
      el('input', {
        type: 'radio', name: 'r-hero', value, checked: value === valueOf(field),
        onchange: () => { setValue('hero', value); clearError('hero'); paint({ still: true }); },
      }),
      el('span', { class: 'option__face' }, src
        ? el('img', { src, alt: name, width: 320, height: 320, loading: 'lazy' })
        : el('span', { class: 'option__none', text: name })));
  };
  const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,image/avif', onchange: () => pickPhoto(field, file) });
  const upload = el('label', { class: 'option option--hero option--upload' }, file,
    el('span', { class: 'option__face' },
      svg('<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 16 V5 M7 9.5 L12 4.5 L17 9.5 M4.5 15.5 V19.5 H19.5 V15.5"/></svg>'),
      el('span', { class: 'option__none', text: t(photo ? 'uploadOther' : 'upload') })));
  const ready = field.values.filter((v) => v !== 'none' && !CUSTOM_HEROES.includes(v)).map((v) => option(v, heroUrl(v)));
  return [el('span', { class: 'field__label', 'aria-hidden': 'true', text: labelFor('hero') }),
    el('div', { class: 'options' }, option('none'), upload, photo && option(photo.kind, photo.url), ...ready)];
}

async function pickPhoto(field, input) {
  const [file] = input.files;
  if (!file) return;
  clearError('hero');
  try {
    const next = await preparePhoto(file);
    if (photo) URL.revokeObjectURL(photo.url);
    photo = next;
  } catch {
    input.value = '';
    return showFieldErrors([{ field: 'hero', code: 'bad_image' }], false);
  }
  setValue('hero', photo.kind);
  document.querySelector('[data-field="hero"]').replaceWith(buildField(field));
  document.querySelector('[name="r-hero"]:checked')?.focus({ preventScroll: true });
  paint({ still: true });
}

function buildChoice(field) {
  if (field.name === 'hero') return buildHeroes(field);
  const names = { lang: (v) => LANG_FULL[v], theme: (v) => t(`theme_${v}`), effect: (v) => t(`effect_${v}`), unit: (v) => t(`unit_${v}`), motion: (v) => t(`motion_${v}`), game: (v) => t(`game_${v}`) };
  const options = field.values.map((value) => {
    const input = el('input', {
      type: 'radio', name: `r-${field.name}`, value, checked: value === valueOf(field),
      onchange: () => {
        setValue(field.name, value);
        if (field.name === 'lang') buildForm(); // готові тексти міняють мову
        if (field.name === 'lang') $('fields-look').querySelector(`[name="r-lang"][value="${value}"]`).focus();
        if (field.name === 'game' && value !== 'none') stage = 'intro';
        paint({ still: !['effect', 'motion', 'game'].includes(field.name) });
      },
    });
    const icon = field.name === 'effect' && SPRITES[value]?.[0];
    const swatch = icon
      ? el('img', { class: 'option__icon', src: spriteUrl(icon), alt: '', width: 128, height: 128 })
      : field.name === 'theme' && el('span', { class: 'swatch', 'data-theme': value, 'aria-hidden': 'true' });
    return el('label', { class: 'option' }, input, el('span', { class: 'option__face' }, swatch, el('span', { text: names[field.name](value) })));
  });
  return [el('span', { class: 'field__label', 'aria-hidden': 'true', text: labelFor(field.name) }), el('div', { class: 'options' }, ...options)];
}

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
  const wanted = FINAL_FIELDS.includes(name) ? 'final' : 'intro';
  // Новорічний лист видно лише без інею, тож там усі слова показуємо у фіналі
  const next = draft.templateId === 'newyear' ? 'final' : wanted;
  if (next === stage && !document.querySelector('#preview .gate')) return;
  stage = next;
  paint({ still: true });
}

function edited(field) {
  clearError(field.name);
  paintSoon(COVER.includes(field.name) ? { gates: ['cover'] } : {});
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
  for (const { field, code } of errors) {
    const box = document.querySelector(`[data-field="${field}"]`);
    if (!box) continue;
    box.classList.add('has-error');
    box.querySelector('.field__error').textContent = UI[ui][`e_${code}`] ?? (code === 'type' ? t('e_required') : t('e_other'));
    box.querySelector('input, textarea')?.setAttribute('aria-invalid', 'true');
  }
  if (!submitting) return;
  document.querySelector('.has-error :is(input, textarea)')?.focus();
  $('error').textContent = t('e_validation');
}

const ERROR_TEXT = {
  rate_limited: 'e_rate_limited', captcha_failed: 'e_captcha_failed', captcha_unavailable: 'e_captcha_failed', network: 'e_network',
};

/* ---------- Капча ---------- */
function loadCaptcha() {
  window.onTurnstileReady = renderCaptcha;
  document.head.append(el('script', {
    src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileReady', async: true,
    onerror: () => { captcha.failed = true; },
  }));
}

function renderCaptcha() {
  if (!window.turnstile) return;
  if (captcha.id !== null) window.turnstile.remove(captcha.id);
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
const linkTo = (id) => new URL(`card.html?id=${encodeURIComponent(id)}`, location.href).href;

// М'яка перевірка для зручності. Справжній ліміт рахує сервер.
const blockedUntil = () => {
  // Якщо ліміт змінили, старе обмеження в браузері більше не діє
  const { until, limit } = store.get('yc_limit', {});
  return limit === GUEST_DAILY_LIMIT && until > Date.now() / 1000 ? until : 0;
};

function paintLimit() {
  const until = blockedUntil();
  for (const button of submits) {
    button.disabled = sending || until > 0;
    button.textContent = t(sending ? 'creating' : 'create');
  }
  $('note').textContent = until ? fill(t('limitToday'), { when: formatDate(until, DATE_TIME) }) : fill(t('guestNote'), { n: GUEST_DAILY_LIMIT });
}

const submits = [$('submit'), $('dock-submit')];

function showError(key) {
  $('error').textContent = t(key);
  $('error').scrollIntoView({ block: 'center' });
}

async function submit(event) {
  event.preventDefault();
  if (sending || blockedUntil()) return;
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
    store.set('yc_cards', [{ id: result.id, templateId, to: payload.to, hero: payload.hero, expiresAt: result.expiresAt }, ...cards].slice(0, 30));
    if (result.remaining === 0) store.set('yc_limit', { until: result.resetAt, limit: GUEST_DAILY_LIMIT });
    paintMine();
    showDone({ ...result, templateId, to: payload.to, hero: payload.hero, photoUrl: photo?.url });
  } catch (err) {
    if (err.code === 'daily_limit') {
      store.set('yc_limit', { until: err.details.resetAt, limit: GUEST_DAILY_LIMIT });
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
  qr.style = style;
  drawQr($('done-qr'), { ...qr, caption: t('qrScan') });
  $('done-styles').replaceChildren(...Object.keys(QR_STYLES).map((id) =>
    el('label', { class: 'qr-style', title: t(`qr_${id}`) },
      el('input', { type: 'radio', name: 'qr-style', value: id, checked: id === style, 'aria-label': t(`qr_${id}`), onchange: () => { qr.style = id; drawQr($('done-qr'), { ...qr, caption: t('qrScan') }); } }),
      el('span', { class: 'qr-style__dot', 'data-qr': id }))));
}

function showDone({ id, expiresAt, templateId, to, hero = 'none', photoUrl }) {
  const url = linkTo(id);
  const custom = CUSTOM_HEROES.includes(hero);
  qr = { url, name: to, cover: ['photo', 'chibi', 'pepper', 'carrot'].includes(hero), hero: custom && photoUrl ? photoUrl : custom || hero === 'none' ? spriteUrl('love_letter') : heroUrl(hero) };
  paintQr(STYLE_FOR[templateId]);
  $('done-text').textContent = fill(t('doneText'), { date: formatDate(expiresAt, DATE) });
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

function paintMine() {
  const cards = store.get('yc_cards', []).filter((c) => c.expiresAt > Date.now() / 1000);
  $('mine').hidden = cards.length === 0;
  $('mine-list').replaceChildren(...cards.map((c) =>
    el('li', {},
      el('a', { href: linkTo(c.id), text: `${t(`t_${c.templateId}`)}: ${c.to}` }),
      el('span', { text: fill(t('until'), { date: formatDate(c.expiresAt, DATE) }) }),
      el('button', { class: 'link-btn', type: 'button', text: t('showLink'), onclick: () => showDone(c) }))));
}

/* ---------- Мова сайту ---------- */
function buildLangs() {
  $('ui-langs').setAttribute('aria-label', t('langLabel'));
  $('ui-langs').replaceChildren(...LANGS.map((lang) =>
    el('button', { type: 'button', lang, title: LANG_FULL[lang], 'aria-pressed': String(lang === ui), text: LANG_NAMES[lang], onclick: () => setUi(lang) })));
}

function setUi(lang) {
  ui = lang;
  store.set('yc_ui', lang);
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
  $('preview-close').setAttribute('aria-label', t('back'));
  $('error').textContent = '';
  buildLangs();
  buildStamps();
  buildForm();
  paintLimit();
  paintMine();
  paint({ still: true });
}

/* ---------- Перегляд на весь екран (телефон) ---------- */
const phone = matchMedia('(max-width: 860px)');
const behind = () => document.querySelectorAll('.top, .intro, .stamps, .sheet, .mine, .dock');

function setPreview(open) {
  document.body.classList.toggle('preview-open', open);
  behind().forEach((node) => { node.inert = open; });
  if (open) stage = 'intro';
  paint();
  $(open ? 'preview-close' : 'preview-open').focus({ preventScroll: true });
}
const previewOpen = () => document.body.classList.contains('preview-open');

$('preview-open').addEventListener('click', () => {
  history.pushState({ preview: true }, ''); // щоб кнопка «Назад» телефона закривала перегляд, а не сайт
  setPreview(true);
});
$('preview-close').addEventListener('click', () => history.back());
addEventListener('popstate', () => { if (previewOpen()) setPreview(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && previewOpen()) history.back(); });
phone.addEventListener('change', () => { if (previewOpen()) history.back(); else paint({ still: true }); });

$('form').addEventListener('submit', submit);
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

paintUi();
loadCaptcha();
