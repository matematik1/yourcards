// Сторінка отримувача: card.html?id=... або uk/flowers?id=... (той самий вміст, але зі своїм прев'ю в чатах)
import { CUSTOM_HEROES } from '../assets/templates.js';
import { getCard, getImage, reportCard } from './db.js';
import { openMedia } from './media.js';
import { REPORT_REASONS, validateCard } from './validate.js';
import { renderCard } from './card.js';
import { CARD, UI, browserLang } from './i18n.js';
import { region } from './region.js';
import { el } from './dom.js';
import { saveCard } from './save.js';

const stage = document.getElementById('stage');
const finale = document.getElementById('finale');
const own = document.getElementById('own');
const save = document.getElementById('save');
const saveError = document.getElementById('save-error');
const id = new URLSearchParams(location.search).get('id') ?? '';
let lang = browserLang();

/** Чи створено цю листівку в цьому ж браузері. */
function isMine() {
  try {
    return JSON.parse(localStorage.getItem('yc_cards') ?? '[]').some((c) => c.id === id);
  } catch {
    return false; // сховище закрите або зіпсоване
  }
}

function showOwnLink(language) {
  own.textContent = CARD[language].makeOwn;
  own.hidden = false;
  finale.classList.add('is-shown');
}

/** Скарга доступна весь час, а не лише у фіналі. */
function setUpReport(language) {
  const t = CARD[language];
  const at = (name) => document.getElementById(name);
  const open = at('report');
  const box = at('report-box');
  const state = at('report-state');
  const [yes, no] = [at('report-yes'), at('report-no')];
  open.textContent = t.report;
  at('privacy').textContent = t.privacy;
  at('privacy').href = new URL(`../${language}/privacy`, import.meta.url).href;
  at('report-title').textContent = t.reportTitle;
  no.textContent = t.reportCancel;
  yes.textContent = t.reportSend;
  at('report-list').replaceChildren(...REPORT_REASONS.map((reason, i) => el('label', {}, el('input', { type: 'radio', name: 'reason', value: reason, checked: i === 0 }), t.reasons[reason])));
  open.onclick = () => { state.textContent = ''; box.showModal(); };
  no.onclick = () => box.close();
  yes.onclick = async () => {
    yes.disabled = true;
    try {
      await reportCard(id, box.querySelector(':checked').value);
      box.close();
      open.replaceWith(el('span', { role: 'status', text: t.reportDone }));
    } catch {
      state.textContent = t.reportFail;
    }
    yes.disabled = false;
  };
  open.hidden = at('privacy').hidden = false;
}

function showMessage(title, text, retry) {
  finale.hidden = false;
  document.documentElement.lang = lang;
  stage.replaceChildren(
    el('div', { class: 'viewer__message' },
      el('h1', { text: title }),
      text && el('p', { text }),
      retry && el('button', { class: 'btn', type: 'button', text: CARD[lang].retry, onclick: load })));
}

async function load() {
  let t = CARD[lang];
  if (id) stage.replaceChildren(el('p', { class: 'viewer__loading', role: 'status', text: t.loading }));
  const asked = id ? getCard(id, isMine()) : null;
  asked?.catch(() => {}); // помилку розбираємо нижче
  // Листівку показуємо мовою, якою її створили; від країни залежать лише повідомлення сайту
  lang = browserLang((await region()).ru);
  t = CARD[lang];
  if (!id) {
    showMessage(t.missingTitle, t.missingText);
    return showOwnLink(lang);
  }

  let card;
  try {
    // Повторна перевірка: шаблон із бази теж має бути з whitelist
    const checked = validateCard(await asked);
    if (!checked.ok) throw Object.assign(new Error('invalid'), { code: 'not_found' });
    card = checked.value;
  } catch (err) {
    if (err.code === 'not_found') {
      showMessage(t.missingTitle, t.missingText);
      return showOwnLink(lang);
    }
    return showMessage(t.failTitle, err.code === 'rate_limited' ? t.busyText : t.failText, true);
  }

  // Без картинки листівка теж відкриється: на її місці буде конверт
  const photo = CUSTOM_HEROES.includes(card.payload.hero)
    ? await getImage(id).then(openMedia).catch((err) => { console.error(err); return undefined; })
    : undefined;

  document.documentElement.lang = card.payload.lang;
  document.title = card.payload.title || UI[card.payload.lang].t_months;
  setUpReport(card.payload.lang);
  const holder = el('div', { class: 'viewer__card' });
  stage.replaceChildren(holder);
  // Кнопки зʼявляються лише у фіналі, а місце під них є одразу: листівка не стрибає
  finale.hidden = false;
  renderCard(holder, card, { photo, onReveal: () => setTimeout(() => showFinale(card, photo), 900) });
}

function showFinale(card, photo) {
  const t = CARD[card.payload.lang];
  save.textContent = t.save;
  save.hidden = false;
  save.onclick = async () => {
    save.disabled = true;
    save.textContent = t.saving;
    saveError.textContent = '';
    try {
      await saveCard(card, { photo }, `yourcards-${id}.png`);
    } catch (err) {
      console.error(err);
      saveError.textContent = t.saveFail;
    }
    save.disabled = false;
    save.textContent = t.save;
  };
  showOwnLink(card.payload.lang);
}

load();
