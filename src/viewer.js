// Сторінка отримувача: card.html?id=...
import { getCard, imageUrl } from './db.js';
import { validateCard } from './validate.js';
import { renderCard } from './card.js';
import { CARD, UI, browserLang } from './i18n.js';
import { el } from './dom.js';

const stage = document.getElementById('stage');
const own = document.getElementById('own');
const id = new URLSearchParams(location.search).get('id') ?? '';
const lang = browserLang();

function showOwnLink(language) {
  own.textContent = CARD[language].makeOwn;
  own.hidden = false;
}

function showMessage(title, text, retry) {
  document.documentElement.lang = lang;
  stage.replaceChildren(
    el('div', { class: 'viewer__message' },
      el('h1', { text: title }),
      text && el('p', { text }),
      retry && el('button', { class: 'btn', type: 'button', text: CARD[lang].retry, onclick: load })));
}

async function load() {
  const t = CARD[lang];
  if (!id) {
    showMessage(t.missingTitle, t.missingText);
    return showOwnLink(lang);
  }
  stage.replaceChildren(el('p', { class: 'viewer__loading', role: 'status', text: t.loading }));

  let card;
  try {
    // Повторна перевірка: шаблон із бази теж має бути з whitelist
    const checked = validateCard(await getCard(id));
    if (!checked.ok) throw Object.assign(new Error('invalid'), { code: 'not_found' });
    card = checked.value;
  } catch (err) {
    if (err.code === 'not_found') {
      showMessage(t.missingTitle, t.missingText);
      return showOwnLink(lang);
    }
    return showMessage(t.failTitle, err.code === 'rate_limited' ? t.busyText : t.failText, true);
  }

  document.documentElement.lang = card.payload.lang;
  document.title = card.payload.title || UI[card.payload.lang].t_months;
  const holder = el('div', { class: 'viewer__card' });
  stage.replaceChildren(holder);
  renderCard(holder, card, { photoUrl: imageUrl(id) });
  showOwnLink(card.payload.lang);
}

load();
