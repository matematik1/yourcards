// Сторінка за приводом (uk/lystivka-podiaka тощо): жива листівка і готові тексти, які переходять у конструктор.
import './gate.js';
import { renderCard } from './card.js';
import { validateCard } from './validate.js';
import { CARD, UI } from './i18n.js';

const lang = document.documentElement.lang;
const holder = document.getElementById('demo');
const templateId = holder.dataset.template;
const card = validateCard({ templateId, payload: { ...CARD[lang].defaults[templateId], to: UI[lang].p_to, from: 'YourCards', lang } });
if (card.ok) {
  document.fonts.ready.then(() => {
    holder.replaceChildren();
    renderCard(holder, card.value);
  });
} else console.error(card.errors);

for (const link of document.querySelectorAll('.wish')) {
  link.addEventListener('click', () => {
    try { sessionStorage.setItem('yc_wish', link.textContent); } catch { /* приватний режим */ }
  });
}
